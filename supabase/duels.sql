-- ============================================================
--  ЭТАП 15.3: ДУЭЛЬ НЕДЕЛИ
--  Вызываешь друга: кто наберёт больше XP с понедельника по воскресенье.
--  Одна дуэль на пару в неделю. Счёт приложение считает само из активности.
--  Нужен уже выполненный friends.sql. Выполни файл целиком в SQL Editor, повторно — можно.
-- ============================================================

create table if not exists public.duels (
  user_a     uuid not null references auth.users (id) on delete cascade,
  user_b     uuid not null references auth.users (id) on delete cascade,
  week       date not null,            -- понедельник недели дуэли
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b, week),
  check (user_a < user_b),
  check (extract(isodow from week) = 1)
);
create index if not exists duels_user_b_idx on public.duels (user_b);

alter table public.duels enable row level security;
drop policy if exists "duels_read_own" on public.duels;
create policy "duels_read_own" on public.duels
  for select using (auth.uid() = user_a or auth.uid() = user_b);
revoke insert, update, delete on public.duels from anon, authenticated;

-- Вызвать друга на дуэль этой недели. week — понедельник у вызывающего.
-- true — дуэль началась, false — на этой неделе вы уже деретесь.
create or replace function public.start_duel(friend uuid, week date)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  inserted int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if week is null or extract(isodow from week) <> 1
     or week < current_date - 7 or week > current_date + 1 then
    raise exception 'bad_week';
  end if;
  if not exists (
    select 1 from public.friendships
    where user_a = least(me, friend) and user_b = greatest(me, friend)
  ) then raise exception 'not_friends'; end if;
  insert into public.duels (user_a, user_b, week, created_by)
    values (least(me, friend), greatest(me, friend), start_duel.week, me)
    on conflict do nothing;
  get diagnostics inserted = row_count;
  return inserted > 0;
end;
$$;

revoke all on function public.start_duel(uuid, date) from public, anon;
grant execute on function public.start_duel(uuid, date) to authenticated;
grant select on public.duels to authenticated;
