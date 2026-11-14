-- ============================================================
--  ЭТАП 16.1: БОТЫ-СОПЕРНИКИ В ЛИГАХ
--  Пока людей мало, группа добирается ботами до 10 участников. Боты честно помечены
--  в интерфейсе. Каждый новый человек в группе вытесняет одного бота.
--  XP бота растёт в течение дня и недели, у каждого свой темп и выходные.
--  Нужен уже выполненный leagues.sql. Выполни файл целиком в SQL Editor, повторно — можно.
-- ============================================================

alter table public.league_groups add column if not exists bots smallint not null default 0;
alter table public.league_groups drop constraint if exists league_groups_bots_check;
alter table public.league_groups add constraint league_groups_bots_check check (bots between 0 and 10);

-- Уже созданные группы этой недели тоже добираем до 10.
update public.league_groups g
  set bots = greatest(0, 10 - (select count(*) from public.league_members m where m.group_id = g.id))
  where g.week >= current_date - 6 and g.bots = 0;

-- Число 0..n-1 из хеша строки: у каждого бота свои, но всегда одинаковые числа.
create or replace function public.league_hash(seed text, n integer)
returns integer
language sql
immutable
as $$
  select (('x' || substr(md5(seed), 1, 7))::bit(28)::int % n);
$$;

-- XP бота к текущему моменту. Сегодняшний день растёт по часам (UTC).
create or replace function public.league_bot_xp(grp uuid, idx integer, week date, tier integer)
returns integer
language sql
stable
as $$
  select coalesce(sum(
    case
      when public.league_hash(grp::text || ':' || idx || ':' || d || ':rest', 5) = 0 then 0  -- выходной
      else least(200, 10 + 8 * tier + public.league_hash(grp::text || ':' || idx || ':' || d, 20 + 8 * idx))
        * case when week + d = current_date then extract(epoch from (now() - date_trunc('day', now()))) / 86400.0 else 1 end
    end
  ), 0)::int
  from generate_series(0, least(6, current_date - week)) d
  where week + d <= current_date;
$$;

create or replace function public.league_bot_name(grp uuid, idx integer)
returns text
language sql
immutable
as $$
  select (array[
    'Сова', 'Ёжик', 'Кит', 'Енот', 'Лис', 'Барс', 'Пингвин', 'Сокол', 'Панда', 'Волк',
    'Тигр', 'Орёл', 'Бобр', 'Рысь', 'Дельфин', 'Медведь', 'Ворон', 'Хомяк', 'Лев', 'Филин'
  ])[1 + (public.league_hash(grp::text || ':name', 20) + idx) % 20];  -- в одной группе имена не повторяются
$$;

-- Таблица группы теперь с ботами: bot = true у ботов.
drop function if exists public.league_board(date);
drop function if exists public.league_standings(uuid);
create function public.league_standings(grp uuid)
returns table (user_id uuid, name text, xp integer, rank integer, size integer, bot boolean)
language sql
security definer set search_path = public
stable
as $$
  select s.user_id, s.name, s.xp,
    (row_number() over (order by s.xp desc, s.joined_at))::int,
    (count(*) over ())::int,
    s.bot
  from (
    select m.user_id, p.name, m.joined_at, public.league_xp(m.user_id, m.week) as xp, false as bot
    from public.league_members m
    left join public.profiles p on p.id = m.user_id
    where m.group_id = grp
    union all
    select md5(g.id::text || ':bot:' || i)::uuid, public.league_bot_name(g.id, i), g.created_at,
      public.league_bot_xp(g.id, i, g.week, g.tier), true
    from public.league_groups g
    cross join generate_series(1, g.bots) i
    where g.id = grp
  ) s;
$$;

create function public.league_board(week date)
returns table (id uuid, name text, avatar text, xp integer, rank integer, size integer, tier smallint, me boolean, bot boolean)
language sql
security definer set search_path = public
stable
as $$
  select s.user_id, s.name, p.avatar, s.xp, s.rank, s.size, m.tier, s.user_id = auth.uid(), s.bot
  from public.league_members m
  cross join lateral public.league_standings(m.group_id) s
  left join public.profiles p on p.id = s.user_id and not s.bot
  where auth.uid() is not null and m.user_id = auth.uid() and m.week = league_board.week
  order by s.rank;
$$;

-- Вход в лигу: новая группа рождается с 10 ботами, каждый человек вытесняет одного.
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
  added int;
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
      new_tier := greatest(0, prev.tier - 1);
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('league:' || week::text || ':' || new_tier::text));
  select g.id into gid from public.league_groups g
    where g.week = join_league.week and g.tier = new_tier
      and (select count(*) from public.league_members m where m.group_id = g.id) < 30
    order by g.created_at limit 1;
  if gid is null then
    insert into public.league_groups (week, tier, bots) values (join_league.week, new_tier, 10) returning id into gid;
  end if;

  insert into public.league_members (user_id, week, group_id, tier, prev_tier, prev_rank, prev_size)
    values (me, join_league.week, gid, new_tier,
      case when p_rank is not null then prev.tier end, p_rank, p_size)
    on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then
    update public.league_groups set bots = greatest(0, bots - 1) where id = gid;
  end if;

  return jsonb_build_object('joined', true, 'tier', new_tier,
    'prev_tier', case when p_rank is not null then prev.tier end, 'prev_rank', p_rank, 'prev_size', p_size);
end;
$$;

revoke all on function public.league_standings(uuid) from public, anon, authenticated;
revoke all on function public.league_bot_xp(uuid, integer, date, integer) from public, anon, authenticated;
revoke all on function public.league_board(date) from public, anon;
grant execute on function public.league_board(date) to authenticated;
