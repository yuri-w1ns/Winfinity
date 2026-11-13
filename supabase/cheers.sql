-- ============================================================
--  ЭТАП 15.2: «КРАСАВА» — ПОДБОДРИТЬ ДРУГА
--  Один огонёк от тебя другу в день. Друг видит его при входе и получает пуш.
--  Нужен уже выполненный friends.sql. Выполни этот файл целиком в Supabase → SQL Editor.
--  Повторный запуск безопасен.
-- ============================================================

create table if not exists public.cheers (
  from_user  uuid not null references auth.users (id) on delete cascade,
  to_user    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  emoji      text not null default '🔥',
  seen       boolean not null default false,
  pushed     boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, day),
  check (from_user <> to_user)
);
create index if not exists cheers_to_user_idx on public.cheers (to_user, seen);

alter table public.cheers enable row level security;
drop policy if exists "cheers_read_own" on public.cheers;
create policy "cheers_read_own" on public.cheers
  for select using (auth.uid() = from_user or auth.uid() = to_user);
-- Писать — только через функции ниже.
revoke insert, update, delete on public.cheers from anon, authenticated;

-- Подбодрить друга. day — сегодняшняя дата у отправителя (у всех свой часовой пояс).
-- true — огонёк отправлен, false — сегодня уже был.
create or replace function public.send_cheer(friend uuid, day date, emoji text default '🔥')
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  inserted int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if day is null or day < current_date - 1 or day > current_date + 1 then raise exception 'bad_day'; end if;
  if emoji not in ('🔥', '💪', '👏') then emoji := '🔥'; end if;
  if not exists (
    select 1 from public.friendships
    where user_a = least(me, friend) and user_b = greatest(me, friend)
  ) then raise exception 'not_friends'; end if;
  insert into public.cheers (from_user, to_user, day, emoji)
    values (me, friend, send_cheer.day, send_cheer.emoji)
    on conflict do nothing;
  get diagnostics inserted = row_count;
  return inserted > 0;
end;
$$;

-- Новые огоньки мне: возвращает их и сразу помечает просмотренными.
create or replace function public.take_cheers()
returns table (from_id uuid, name text, avatar text, emoji text, created_at timestamptz)
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  return query
    with taken as (
      update public.cheers c set seen = true
      where c.to_user = auth.uid() and not c.seen
      returning c.from_user, c.emoji, c.created_at
    )
    select t.from_user, p.name, p.avatar, t.emoji, t.created_at
    from taken t left join public.profiles p on p.id = t.from_user
    order by t.created_at;
end;
$$;

-- Лента друзей: то же, что в friends.sql, плюс когда ты последний раз подбодрил друга.
drop function if exists public.friends_overview();
create function public.friends_overview()
returns table (
  id uuid, name text, avatar text, total_xp integer, friends_since timestamptz, activity jsonb, cheered_on date
)
language sql
security definer set search_path = public
stable
as $$
  with mine as (
    select case when f.user_a = auth.uid() then f.user_b else f.user_a end as friend_id, f.created_at
    from public.friendships f
    where auth.uid() is not null and (f.user_a = auth.uid() or f.user_b = auth.uid())
  )
  select p.id, p.name, p.avatar, p.total_xp, m.created_at,
    coalesce((
      select jsonb_agg(jsonb_build_object('d', d.day, 'xp', d.xp, 'n', d.n) order by d.day)
      from (
        select c.day, sum(c.xp)::int as xp, count(*) filter (where c.kind <> 'penalty')::int as n
        from public.completions c
        where c.user_id = p.id and c.day >= current_date - 400
        group by c.day
      ) d
    ), '[]'::jsonb),
    (select max(ch.day) from public.cheers ch where ch.from_user = auth.uid() and ch.to_user = p.id)
  from mine m
  join public.profiles p on p.id = m.friend_id;
$$;

revoke all on function public.send_cheer(uuid, date, text) from public, anon;
revoke all on function public.take_cheers() from public, anon;
revoke all on function public.friends_overview() from public, anon;
grant execute on function public.send_cheer(uuid, date, text) to authenticated;
grant execute on function public.take_cheers() to authenticated;
grant execute on function public.friends_overview() to authenticated;
