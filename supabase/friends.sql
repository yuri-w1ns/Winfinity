-- ============================================================
--  ЭТАП 15: ДРУЗЬЯ (первая версия)
--  Друга добавляют по коду вида K7M-2QX или по ссылке с этим кодом.
--  Поиска по всем пользователям нет: так безопаснее для школьников.
--  Друг видит только цифры: имя, аватарку, уровень, серию и сколько дел сделано.
--  Названия задач другу не видны.
--  Выполни этот файл целиком в Supabase → SQL Editor. Повторный запуск безопасен.
-- ============================================================

-- Код друга: 6 символов без похожих (нет 0/O, 1/I/L), через дефис.
create or replace function public.gen_friend_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    code := substr(code, 1, 3) || '-' || substr(code, 4, 3);
    exit when not exists (select 1 from public.profiles where friend_code = code);
  end loop;
  return code;
end;
$$;

alter table public.profiles add column if not exists friend_code text;
update public.profiles set friend_code = public.gen_friend_code() where friend_code is null;
alter table public.profiles alter column friend_code set default public.gen_friend_code();
create unique index if not exists profiles_friend_code_uniq on public.profiles (friend_code);
-- Код меняет только база: в grant update на profiles этого столбца нет.

-- Дружба — одна строка на пару, меньший id всегда в user_a.
create table if not exists public.friendships (
  user_a     uuid not null references auth.users (id) on delete cascade,
  user_b     uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index if not exists friendships_user_b_idx on public.friendships (user_b);

alter table public.friendships enable row level security;
drop policy if exists "friendships_read_own" on public.friendships;
create policy "friendships_read_own" on public.friendships
  for select using (auth.uid() = user_a or auth.uid() = user_b);
-- Добавлять и удалять — только через функции ниже, напрямую нельзя.
revoke insert, update, delete on public.friendships from anon, authenticated;

-- Добавить друга по коду. Возвращает его имя и аватарку.
create or replace function public.add_friend(code text)
returns json
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  clean text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  friend public.profiles%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if length(clean) <> 6 then raise exception 'code_not_found'; end if;
  select * into friend from public.profiles
    where friend_code = substr(clean, 1, 3) || '-' || substr(clean, 4, 3);
  if not found then raise exception 'code_not_found'; end if;
  if friend.id = me then raise exception 'own_code'; end if;
  if (select count(*) from public.friendships where user_a = me or user_b = me) >= 100 then
    raise exception 'too_many_friends';
  end if;
  insert into public.friendships (user_a, user_b)
    values (least(me, friend.id), greatest(me, friend.id))
    on conflict do nothing;
  return json_build_object('id', friend.id, 'name', friend.name, 'avatar', friend.avatar);
end;
$$;

create or replace function public.remove_friend(friend uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.friendships
    where user_a = least(auth.uid(), friend) and user_b = greatest(auth.uid(), friend);
end;
$$;

-- Лента друзей: профиль и активность по дням за ~400 дней (только числа).
-- Серию, «сегодня» и опыт за неделю приложение считает само — по тем же правилам,
-- что и для тебя (заморозка, неделя с понедельника).
create or replace function public.friends_overview()
returns table (
  id uuid, name text, avatar text, total_xp integer, friends_since timestamptz, activity jsonb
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
    ), '[]'::jsonb)
  from mine m
  join public.profiles p on p.id = m.friend_id;
$$;

revoke all on function public.add_friend(text) from public, anon;
revoke all on function public.remove_friend(uuid) from public, anon;
revoke all on function public.friends_overview() from public, anon;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.friends_overview() to authenticated;
