-- ============================================================
--  Winfinity — схема базы данных (Supabase / PostgreSQL)
--  Запускать в Supabase → SQL Editor → New query → Run.
--  Безопасно запускать повторно (IF NOT EXISTS / IF EXISTS).
-- ============================================================

-- ---------- Таблица PROFILES (данные пользователя) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text,
  avatar      text,
  background  text,
  total_xp    integer not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------- Таблица FOLDERS (папки) ----------
create table if not exists public.folders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  icon        text,
  created_at  timestamptz not null default now()
);

-- ---------- Таблица ITEMS (задачи + цели + планы) ----------
create table if not exists public.items (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  type         text not null check (type in ('task', 'goal', 'plan')),
  title        text not null,
  icon         text,
  completed    boolean not null default false,
  folder_id    uuid references public.folders (id) on delete set null,
  sort_order   bigint not null default 0,
  stat_type    text,               -- health | strength | mind | success
  stat_bonus   integer,
  xp_reward    integer not null default 10,
  subtasks     jsonb not null default '[]'::jsonb,  -- список подзадач [{id,title,completed}]
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);

-- Миграция для уже существующей таблицы items (безопасно повторно):
alter table public.items add column if not exists subtasks jsonb not null default '[]'::jsonb;

-- Индексы для быстрых выборок «мои элементы такого-то типа»
create index if not exists items_user_id_idx on public.items (user_id);
create index if not exists items_type_idx    on public.items (user_id, type);
create index if not exists folders_user_id_idx on public.folders (user_id);

-- ============================================================
--  ROW LEVEL SECURITY (RLS) — каждый видит только своё
-- ============================================================
alter table public.profiles enable row level security;
alter table public.folders  enable row level security;
alter table public.items    enable row level security;

-- PROFILES: пользователь управляет только своей строкой (id = его uid)
drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_own" on public.profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- FOLDERS: только строки с его user_id
drop policy if exists "folders_own" on public.folders;
create policy "folders_own" on public.folders
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ITEMS: только строки с его user_id
drop policy if exists "items_own" on public.items;
create policy "items_own" on public.items
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
--  АВТО-СОЗДАНИЕ ПРОФИЛЯ при регистрации нового пользователя
--  (триггер на служебную таблицу auth.users)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Дозаполнение: создать профили для пользователей, зарегистрированных
-- ДО появления триггера (иначе у них не будет строки в profiles).
insert into public.profiles (id, name)
select id, split_part(email, '@', 1)
from auth.users
on conflict (id) do nothing;

-- ============================================================
--  ЗАЩИТА ОТ НАКРУТКИ (аудит, 2026-10)
--  Раньше клиент сам писал total_xp и мог поставить задаче 1 000 000 XP.
--  Теперь: границы наград проверяет база, а опыт считает триггер.
--  Границы совпадают с src/lib/gameRules.js.
-- ============================================================

-- 1) Приводим старые строки к допустимым границам (до создания триггера,
--    чтобы это не изменило уже накопленный опыт).
update public.items set xp_reward = least(greatest(xp_reward, 1), 100)
  where xp_reward not between 1 and 100;
update public.items set stat_bonus = least(greatest(stat_bonus, 1), 10)
  where stat_bonus is not null and stat_bonus not between 1 and 10;

alter table public.items drop constraint if exists items_xp_reward_range;
alter table public.items add constraint items_xp_reward_range
  check (xp_reward between 1 and 100);
alter table public.items drop constraint if exists items_stat_bonus_range;
alter table public.items add constraint items_stat_bonus_range
  check (stat_bonus is null or stat_bonus between 1 and 10);
alter table public.items drop constraint if exists items_stat_type_valid;
alter table public.items add constraint items_stat_type_valid
  check (stat_type is null or stat_type in ('health', 'strength', 'mind', 'success'));
alter table public.items drop constraint if exists items_title_length;
alter table public.items add constraint items_title_length
  check (char_length(title) between 1 and 500);

-- 2) Папка задачи должна принадлежать тому же пользователю.
--    (Внешний ключ проверяет только, что папка существует, — не чья она.)
create or replace function public.check_item_folder_owner()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.folder_id is not null and not exists (
    select 1 from public.folders f
    where f.id = new.folder_id and f.user_id = new.user_id
  ) then
    raise exception 'folder % does not belong to this user', new.folder_id;
  end if;
  return new;
end;
$$;

drop trigger if exists items_folder_owner on public.items;
create trigger items_folder_owner
  before insert or update of folder_id on public.items
  for each row execute function public.check_item_folder_owner();

-- 3) Опыт считает база: при смене completed (или награды у выполненной
--    задачи) total_xp меняется на разницу. Не ниже нуля.
create or replace function public.apply_item_xp()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  delta integer;
begin
  delta := (case when new.completed then new.xp_reward else 0 end)
         - (case when tg_op = 'UPDATE' and old.completed then old.xp_reward else 0 end);
  if delta <> 0 then
    update public.profiles
      set total_xp = greatest(0, total_xp + delta)
      where id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists items_apply_xp on public.items;
create trigger items_apply_xp
  after insert or update of completed, xp_reward on public.items
  for each row execute function public.apply_item_xp();

-- 4) Клиенту можно менять в профиле только имя, аватар и фон.
--    total_xp меняет только триггер выше (он security definer).
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, avatar, background) on public.profiles to authenticated;

-- 5) Полный сброс своих данных (кнопка в Настройках).
create or replace function public.reset_my_data()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from public.items   where user_id = auth.uid();
  delete from public.folders where user_id = auth.uid();
  update public.profiles
    set total_xp = 0, avatar = null, background = null
    where id = auth.uid();
end;
$$;

revoke all on function public.reset_my_data() from public, anon;
grant execute on function public.reset_my_data() to authenticated;
