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
