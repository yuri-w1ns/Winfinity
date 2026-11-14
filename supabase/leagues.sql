-- ============================================================
--  ЭТАП 16: ЛИГИ НЕДЕЛИ
--  Вместо мирового рейтинга: каждую неделю ты в группе до 30 человек своей лиги.
--  Лиги: 0 Бронза, 1 Серебро, 2 Золото, 3 Изумруд, 4 Алмаз.
--  В группу попадаешь, как только набрал первый XP за неделю.
--  В зачёт лиги идёт не больше 200 XP в день: важна регулярность, а не один марафон.
--  В конце недели верхние (до 5) поднимаются, нижние (до 5) и те, у кого 0 XP, опускаются.
--  Нужен уже выполненный schema.sql. Выполни файл целиком в SQL Editor, повторно — можно.
-- ============================================================

create table if not exists public.league_groups (
  id         uuid primary key default gen_random_uuid(),
  week       date not null,                 -- понедельник недели
  tier       smallint not null check (tier between 0 and 4),
  created_at timestamptz not null default now(),
  check (extract(isodow from week) = 1)
);
create index if not exists league_groups_week_tier_idx on public.league_groups (week, tier);

create table if not exists public.league_members (
  user_id   uuid not null references auth.users (id) on delete cascade,
  week      date not null,
  group_id  uuid not null references public.league_groups (id) on delete cascade,
  tier      smallint not null check (tier between 0 and 4),
  -- Итог прошлой недели (для сообщения «поднялся / остался / опустился»).
  prev_tier smallint,
  prev_rank integer,
  prev_size integer,
  joined_at timestamptz not null default now(),
  primary key (user_id, week)
);
create index if not exists league_members_group_idx on public.league_members (group_id);

alter table public.league_groups enable row level security;
alter table public.league_members enable row level security;
-- Читать напрямую нельзя никому: состав группы отдаёт только league_board.
revoke all on public.league_groups from anon, authenticated;
revoke all on public.league_members from anon, authenticated;

-- XP недели для лиги: по каждому дню не больше 200, штрафы не вычитаются.
create or replace function public.league_xp(member uuid, week date)
returns integer
language sql
security definer set search_path = public
stable
as $$
  select coalesce(sum(least(d.xp, 200)), 0)::int
  from (
    select c.day, sum(c.xp) as xp
    from public.completions c
    where c.user_id = member and c.xp > 0
      and c.day between league_xp.week and league_xp.week + 6
    group by c.day
  ) d;
$$;

-- Таблица группы: место, XP, сколько всего в группе.
create or replace function public.league_standings(grp uuid)
returns table (user_id uuid, xp integer, rank integer, size integer)
language sql
security definer set search_path = public
stable
as $$
  select s.user_id, s.xp,
    (row_number() over (order by s.xp desc, s.joined_at))::int,
    (count(*) over ())::int
  from (
    select m.user_id, m.joined_at, public.league_xp(m.user_id, m.week) as xp
    from public.league_members m
    where m.group_id = grp
  ) s;
$$;

-- Куда двигаться по итогам недели: +1, 0 или −1. Та же логика в src/lib/leagues.js.
create or replace function public.league_move(rank integer, size integer, xp integer, tier integer)
returns integer
language sql
immutable
as $$
  select case
    when xp > 0 and tier < 4 and rank <= least(5, ceil(size / 3.0)) then 1
    when tier > 0 and (xp <= 0 or rank > size - least(5, floor(size / 3.0))) then -1
    else 0
  end;
$$;

-- Войти в лигу этой недели (или узнать свою группу, если уже в ней).
-- week — понедельник у пользователя. Пока за неделю нет XP, в группу не записываем.
create or replace function public.join_league(week date)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  cur public.league_members;
  prev public.league_members;
  p_rank int;
  p_size int;
  p_xp int;
  new_tier int := 0;
  gid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if week is null or extract(isodow from week) <> 1
     or week < current_date - 7 or week > current_date + 1 then
    raise exception 'bad_week';
  end if;

  select * into cur from public.league_members m where m.user_id = me and m.week = join_league.week;
  if found then
    return jsonb_build_object('joined', true, 'tier', cur.tier,
      'prev_tier', cur.prev_tier, 'prev_rank', cur.prev_rank, 'prev_size', cur.prev_size);
  end if;

  if public.league_xp(me, week) <= 0 then
    return jsonb_build_object('joined', false);
  end if;

  select * into prev from public.league_members m
    where m.user_id = me and m.week < join_league.week
    order by m.week desc limit 1;
  if found then
    if prev.week = week - 7 then
      select s.rank, s.size, s.xp into p_rank, p_size, p_xp
        from public.league_standings(prev.group_id) s where s.user_id = me;
      new_tier := greatest(0, least(4, prev.tier + public.league_move(p_rank, p_size, p_xp, prev.tier)));
    else
      -- Пропустил неделю или больше — на лигу ниже.
      new_tier := greatest(0, prev.tier - 1);
    end if;
  end if;

  -- Один поток на лигу недели: группы не переполняются при одновременном входе.
  perform pg_advisory_xact_lock(hashtext('league:' || week::text || ':' || new_tier::text));
  select g.id into gid from public.league_groups g
    where g.week = join_league.week and g.tier = new_tier
      and (select count(*) from public.league_members m where m.group_id = g.id) < 30
    order by g.created_at limit 1;
  if gid is null then
    insert into public.league_groups (week, tier) values (join_league.week, new_tier) returning id into gid;
  end if;

  insert into public.league_members (user_id, week, group_id, tier, prev_tier, prev_rank, prev_size)
    values (me, join_league.week, gid, new_tier,
      case when p_rank is not null then prev.tier end, p_rank, p_size)
    on conflict do nothing;

  return jsonb_build_object('joined', true, 'tier', new_tier,
    'prev_tier', case when p_rank is not null then prev.tier end, 'prev_rank', p_rank, 'prev_size', p_size);
end;
$$;

-- Моя группа на неделе: имя, аватарка, XP для лиги и место. Чужим видны только они.
create or replace function public.league_board(week date)
returns table (id uuid, name text, avatar text, xp integer, rank integer, size integer, tier smallint, me boolean)
language sql
security definer set search_path = public
stable
as $$
  select s.user_id, p.name, p.avatar, s.xp, s.rank, s.size, m.tier, s.user_id = auth.uid()
  from public.league_members m
  cross join lateral public.league_standings(m.group_id) s
  left join public.profiles p on p.id = s.user_id
  where auth.uid() is not null and m.user_id = auth.uid() and m.week = league_board.week
  order by s.rank;
$$;

revoke all on function public.league_xp(uuid, date) from public, anon, authenticated;
revoke all on function public.league_standings(uuid) from public, anon, authenticated;
revoke all on function public.join_league(date) from public, anon;
revoke all on function public.league_board(date) from public, anon;
grant execute on function public.join_league(date) to authenticated;
grant execute on function public.league_board(date) to authenticated;
