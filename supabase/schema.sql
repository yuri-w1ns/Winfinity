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
--    Этап 8: награда задачи — размер (10 / 20 / 40 XP, +1 / +2 / +4), поэтому
--    потолок 40 XP и +5. Опыт за уже выполненное это не меняет: он в журнале.
update public.items set xp_reward = least(greatest(xp_reward, 1), 40)
  where xp_reward not between 1 and 40;
update public.items set stat_bonus = least(greatest(stat_bonus, 1), 5)
  where stat_bonus is not null and stat_bonus not between 1 and 5;

alter table public.items drop constraint if exists items_xp_reward_range;
alter table public.items add constraint items_xp_reward_range
  check (xp_reward between 1 and 40);
alter table public.items drop constraint if exists items_stat_bonus_range;
alter table public.items add constraint items_stat_bonus_range
  check (stat_bonus is null or stat_bonus between 1 and 5);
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

-- ============================================================
--  ЭТАП 3: ЖУРНАЛ ВЫПОЛНЕНИЙ, ПРИВЫЧКИ, ЕЖЕДНЕВНЫЕ КВЕСТЫ
--  Каждая отметка «выполнено» — строка в completions. Опыт теперь
--  начисляется по журналу (а не по items.completed), характеристики
--  и аналитика считаются из него же.
-- ============================================================

-- Привычка = задача с повтором по дням недели (0 = вс ... 6 = сб, как Date.getDay()).
-- null — обычная разовая задача.
alter table public.items add column if not exists repeat_days smallint[];
alter table public.items drop constraint if exists items_repeat_days_valid;
alter table public.items add constraint items_repeat_days_valid
  check (repeat_days is null or (repeat_days <@ array[0,1,2,3,4,5,6]::smallint[] and cardinality(repeat_days) > 0));

create table if not exists public.completions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  -- Что выполнено: задача/привычка ИЛИ ежедневный квест (ровно одно из двух).
  item_id      uuid references public.items (id) on delete set null,
  quest_id     text,
  -- Локальная дата пользователя (день, к которому относится выполнение).
  day          date not null,
  completed_at timestamptz not null default now(),
  -- done — выполнено; penalty — штраф за пропущенный день привычки (xp < 0).
  kind         text not null default 'done' check (kind in ('done', 'penalty')),
  xp           integer not null check (xp between -50 and 100),
  stat_type    text check (stat_type is null or stat_type in ('health', 'strength', 'mind', 'success')),
  stat_bonus   integer check (stat_bonus is null or stat_bonus between 1 and 10),
  -- Снимок названия: история и аналитика не теряются, даже если задачу удалили
  -- (тогда item_id станет null, а запись и опыт останутся).
  title        text check (title is null or char_length(title) <= 500)
);

create index if not exists completions_user_day_idx on public.completions (user_id, day);
-- Одна отметка на задачу/квест в день: защита от фарма повторными вставками.
create unique index if not exists completions_item_day_uniq
  on public.completions (item_id, day) where item_id is not null;
create unique index if not exists completions_quest_day_uniq
  on public.completions (user_id, quest_id, day) where quest_id is not null;

alter table public.completions enable row level security;
drop policy if exists "completions_own" on public.completions;
drop policy if exists "completions_select" on public.completions;
drop policy if exists "completions_insert" on public.completions;
drop policy if exists "completions_delete" on public.completions;
create policy "completions_select" on public.completions
  for select using (auth.uid() = user_id);
create policy "completions_insert" on public.completions
  for insert with check (auth.uid() = user_id);
-- Снять можно только свою отметку «выполнено». Штраф удалить нельзя —
-- иначе его можно было бы просто стереть и вернуть опыт.
create policy "completions_delete" on public.completions
  for delete using (auth.uid() = user_id and kind = 'done');
-- Историю не переписываем: только добавить или удалить (снять отметку).
revoke update on public.completions from anon, authenticated;

-- 1) Перенос истории: выполненные разовые задачи -> журнал.
--    Делается ДО триггера опыта, поэтому уже накопленный XP не задваивается.
--    Только при первом запуске (триггеров журнала ещё нет): при повторном
--    запуске проверка дат отклонила бы старые записи и прервала весь скрипт.
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'completions_check') then
    insert into public.completions (user_id, item_id, day, completed_at, xp, stat_type, stat_bonus, title)
    select i.user_id, i.id, (coalesce(i.completed_at, i.created_at))::date,
           coalesce(i.completed_at, i.created_at), i.xp_reward, i.stat_type, i.stat_bonus, i.title
    from public.items i
    where i.completed
      and not exists (select 1 from public.completions c where c.item_id = i.id);
  end if;
end;
$$;

-- 2) Проверки при вставке: задача своя, дата не из далёкого прошлого/будущего,
--    квестов в день не больше 4 (3 квеста + бонус за все три).
create or replace function public.check_completion()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  it public.items%rowtype;
begin
  if (new.item_id is null) = (new.quest_id is null) then
    raise exception 'completion needs exactly one of item_id or quest_id';
  end if;

  if new.item_id is not null then
    select * into it from public.items i where i.id = new.item_id and i.user_id = new.user_id;
    if not found then
      raise exception 'item % does not belong to this user', new.item_id;
    end if;
  end if;

  if new.kind = 'penalty' then
    -- Штраф: только за привычку, только за прошедший день по её расписанию
    -- (не раньше её создания и не старше недели), ровно половина её награды.
    -- Верхняя граница — current_date (UTC): у пользователя восточнее UTC
    -- «вчера» по его времени может совпадать с «сегодня» по UTC.
    if it.id is null or it.repeat_days is null then
      raise exception 'penalty is only for habits';
    end if;
    if new.day not between current_date - 8 and current_date
       or new.day < (it.created_at at time zone 'utc')::date - 1
       or not (extract(dow from new.day)::smallint = any (it.repeat_days)) then
      raise exception 'penalty day % is not a missed habit day', new.day;
    end if;
    if new.xp <> -ceil(it.xp_reward / 2.0)::int or new.stat_bonus is not null then
      raise exception 'penalty must be half of the habit reward';
    end if;
    return new;
  end if;

  -- Обычная отметка «выполнено».
  if new.xp < 0 then
    raise exception 'completion xp must not be negative';
  end if;
  if new.day not between current_date - 1 and current_date + 1 then
    raise exception 'completion day % is out of range', new.day;
  end if;
  if new.quest_id is not null and (
    select count(*) from public.completions c
    where c.user_id = new.user_id and c.day = new.day and c.quest_id is not null
  ) >= 4 then
    raise exception 'daily quest limit reached';
  end if;
  return new;
end;
$$;

drop trigger if exists completions_check on public.completions;
create trigger completions_check
  before insert on public.completions
  for each row execute function public.check_completion();

-- 3) Опыт: + при вставке в журнал, − при удалении. Старый триггер на items убираем.
drop trigger if exists items_apply_xp on public.items;

create or replace function public.apply_completion_xp()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set total_xp = greatest(0, total_xp + new.xp) where id = new.user_id;
    return new;
  else
    update public.profiles set total_xp = greatest(0, total_xp - old.xp) where id = old.user_id;
    return old;
  end if;
end;
$$;

drop trigger if exists completions_apply_xp on public.completions;
create trigger completions_apply_xp
  after insert or delete on public.completions
  for each row execute function public.apply_completion_xp();

-- 4) Сброс данных чистит и журнал (до удаления задач, чтобы не
--    вычитать опыт построчно — профиль всё равно обнуляется).
create or replace function public.reset_my_data()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from public.completions where user_id = auth.uid();
  delete from public.items       where user_id = auth.uid();
  delete from public.folders     where user_id = auth.uid();
  update public.profiles
    set total_xp = 0, avatar = null, background = null
    where id = auth.uid();
end;
$$;

-- ============================================================
--  ЭТАП 4: ПОМОДОРО И НАСТРОЕНИЕ
-- ============================================================

-- 1) Фокус-сессия — тоже строка журнала: kind = 'focus', minutes = длина.
--    Опыт начисляет тот же триггер apply_completion_xp.
alter table public.completions add column if not exists minutes smallint;
alter table public.completions drop constraint if exists completions_kind_check;
alter table public.completions add constraint completions_kind_check
  check (kind in ('done', 'penalty', 'focus'));
alter table public.completions drop constraint if exists completions_minutes_valid;
alter table public.completions add constraint completions_minutes_valid
  check ((kind = 'focus') = (minutes is not null) and (minutes is null or minutes between 5 and 90));

-- Одна отметка задачи в день — только для выполнений и штрафов.
-- Фокус-сессий по одной задаче за день может быть сколько угодно.
drop index if exists public.completions_item_day_uniq;
create unique index completions_item_day_uniq
  on public.completions (item_id, day) where item_id is not null and kind <> 'focus';

create or replace function public.check_completion()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  it public.items%rowtype;
begin
  if new.kind = 'focus' then
    -- Фокус: задача необязательна, квеста нет.
    if new.quest_id is not null then
      raise exception 'focus session cannot reference a quest';
    end if;
  elsif (new.item_id is null) = (new.quest_id is null) then
    raise exception 'completion needs exactly one of item_id or quest_id';
  end if;

  if new.item_id is not null then
    select * into it from public.items i where i.id = new.item_id and i.user_id = new.user_id;
    if not found then
      raise exception 'item % does not belong to this user', new.item_id;
    end if;
  end if;

  if new.kind = 'penalty' then
    -- Штраф: только за привычку, только за прошедший день по её расписанию
    -- (не раньше её создания и не старше недели), ровно половина её награды.
    -- Верхняя граница — current_date (UTC): у пользователя восточнее UTC
    -- «вчера» по его времени может совпадать с «сегодня» по UTC.
    if it.id is null or it.repeat_days is null then
      raise exception 'penalty is only for habits';
    end if;
    if new.day not between current_date - 8 and current_date
       or new.day < (it.created_at at time zone 'utc')::date - 1
       or not (extract(dow from new.day)::smallint = any (it.repeat_days)) then
      raise exception 'penalty day % is not a missed habit day', new.day;
    end if;
    if new.xp <> -ceil(it.xp_reward / 2.0)::int or new.stat_bonus is not null then
      raise exception 'penalty must be half of the habit reward';
    end if;
    return new;
  end if;

  if new.day not between current_date - 1 and current_date + 1 then
    raise exception 'completion day % is out of range', new.day;
  end if;

  if new.kind = 'focus' then
    -- 1 XP за 5 минут, +1 к характеристике, не больше 10 часов фокуса в день.
    if new.xp <> new.minutes / 5 or new.stat_bonus is distinct from 1 or new.stat_type is null then
      raise exception 'focus reward must be 1 XP per 5 minutes and +1 stat';
    end if;
    if coalesce((
      select sum(c.minutes) from public.completions c
      where c.user_id = new.user_id and c.day = new.day and c.kind = 'focus'
    ), 0) + new.minutes > 600 then
      raise exception 'daily focus limit reached';
    end if;
    return new;
  end if;

  -- Обычная отметка «выполнено».
  if new.xp < 0 then
    raise exception 'completion xp must not be negative';
  end if;
  if new.quest_id is not null and (
    select count(*) from public.completions c
    where c.user_id = new.user_id and c.day = new.day and c.quest_id is not null
  ) >= 4 then
    raise exception 'daily quest limit reached';
  end if;
  return new;
end;
$$;

-- 2) Настроение: одна запись на день (повторная отметка перезаписывает).
--    Опыта не даёт — чтобы не было соблазна «ставить хорошее» ради XP.
create table if not exists public.moods (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  mood       smallint not null check (mood between 1 and 5),
  energy     smallint check (energy is null or energy between 1 and 5),
  note       text check (note is null or char_length(note) <= 500),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.moods enable row level security;
drop policy if exists "moods_own" on public.moods;
create policy "moods_own" on public.moods
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3) Сброс данных чистит и настроение.
create or replace function public.reset_my_data()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from public.moods       where user_id = auth.uid();
  delete from public.completions where user_id = auth.uid();
  delete from public.items       where user_id = auth.uid();
  delete from public.folders     where user_id = auth.uid();
  update public.profiles
    set total_xp = 0, avatar = null, background = null
    where id = auth.uid();
end;
$$;

-- ============================================================
--  ЭТАП 6: ИИ-ЧАТ
--  История переписки с ИИ-помощником. Читает и очищает её сам пользователь,
--  а пишет только серверная функция /api/chat ключом service_role:
--  иначе можно подделать «ответ ИИ» в своей истории и подсунуть модели.
-- ============================================================

create table if not exists public.chat_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null check (role in ('user', 'assistant')),
  content    text not null check (char_length(content) between 1 and 8000),
  -- Задания, которые предложил ИИ (кнопки «Добавить» в чате).
  tasks      jsonb,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_user_time_idx on public.chat_messages (user_id, created_at);

alter table public.chat_messages enable row level security;
drop policy if exists "chat_select" on public.chat_messages;
drop policy if exists "chat_insert" on public.chat_messages;
drop policy if exists "chat_delete" on public.chat_messages;
create policy "chat_select" on public.chat_messages
  for select using (auth.uid() = user_id);
-- Очистить историю можно, переписать — нет.
create policy "chat_delete" on public.chat_messages
  for delete using (auth.uid() = user_id);
revoke insert, update on public.chat_messages from anon, authenticated;

-- Сброс данных чистит и чат.
create or replace function public.reset_my_data()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from public.chat_messages where user_id = auth.uid();
  delete from public.moods         where user_id = auth.uid();
  delete from public.completions   where user_id = auth.uid();
  delete from public.items         where user_id = auth.uid();
  delete from public.folders       where user_id = auth.uid();
  update public.profiles
    set total_xp = 0, avatar = null, background = null
    where id = auth.uid();
end;
$$;

-- ============================================================
--  ЭТАП 7: КАЛЕНДАРЬ, ИДЕИ И ДОСТИЖЕНИЯ В БАЗЕ, КАРТИНКИ В STORAGE
--  Раньше эти данные жили только в браузере: с другого устройства их не было.
-- ============================================================

create table if not exists public.calendar_events (
  id         uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  text       text not null check (char_length(text) between 1 and 500),
  completed  boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists calendar_events_user_day_idx on public.calendar_events (user_id, day);

create table if not exists public.notes (
  id         uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  content    text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now()
);
create index if not exists notes_user_time_idx on public.notes (user_id, created_at);

-- Открытые достижения: одна строка на достижение.
create table if not exists public.achievements (
  user_id        uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null check (char_length(achievement_id) between 1 and 64),
  unlocked_at    timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

alter table public.calendar_events enable row level security;
alter table public.notes           enable row level security;
alter table public.achievements    enable row level security;
drop policy if exists "calendar_events_own" on public.calendar_events;
drop policy if exists "notes_own" on public.notes;
drop policy if exists "achievements_own" on public.achievements;
create policy "calendar_events_own" on public.calendar_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notes_own" on public.notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "achievements_own" on public.achievements
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Аватар и фон — файлами в Storage, а в профиле только ссылка.
-- Каждый пишет только в свою папку avatars/<user_id>/. Если Storage недоступен
-- (например, у роли нет прав), блок не валит весь скрипт: приложение тогда
-- просто продолжит хранить картинки в профиле, как раньше.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public)
      values ('avatars', 'avatars', true)
      on conflict (id) do nothing;
    drop policy if exists "avatars_insert_own" on storage.objects;
    drop policy if exists "avatars_select_own" on storage.objects;
    drop policy if exists "avatars_delete_own" on storage.objects;
    create policy "avatars_insert_own" on storage.objects for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy "avatars_select_own" on storage.objects for select to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy "avatars_delete_own" on storage.objects for delete to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
exception when others then
  raise notice 'Storage не настроен: %', sqlerrm;
end
$$;

-- Сброс данных чистит и новые таблицы.
create or replace function public.reset_my_data()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from public.achievements    where user_id = auth.uid();
  delete from public.notes           where user_id = auth.uid();
  delete from public.calendar_events where user_id = auth.uid();
  delete from public.chat_messages   where user_id = auth.uid();
  delete from public.moods           where user_id = auth.uid();
  delete from public.completions     where user_id = auth.uid();
  delete from public.items           where user_id = auth.uid();
  delete from public.folders         where user_id = auth.uid();
  update public.profiles
    set total_xp = 0, avatar = null, background = null
    where id = auth.uid();
end;
$$;

-- ============================================================
--  ЭТАП 8: ЧЕСТНАЯ ЭКОНОМИКА ОПЫТА (по итогам аудита)
--  Раньше клиент сам присылал xp в журнал: можно было создать задачу,
--  «выполнить» её на 100 XP, удалить и повторить. Теперь:
--  * награду за задачу и квест берёт база, а не клиент;
--  * разовую задачу нельзя выполнить второй раз;
--  * за день не больше DAILY_XP_CAP опыта (src/lib/gameRules.js), сверх — 0;
--  * проверки одного пользователя идут по очереди (advisory lock),
--    поэтому параллельные запросы не обходят лимиты.
-- ============================================================

create or replace function public.check_completion()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  it public.items%rowtype;
  daily_cap constant int := 400;   -- DAILY_XP_CAP
  quest_xp constant int := 15;     -- xp квеста (src/data/quests.js)
  quest_bonus constant int := 3;   -- statBonus квеста
  all_quests_xp constant int := 25; -- QUEST_ALL_BONUS_XP
  earned int;
begin
  -- Все вставки одного пользователя — строго по очереди до конца транзакции.
  perform pg_advisory_xact_lock(hashtext('completions:' || new.user_id::text));

  if new.kind = 'focus' then
    if new.quest_id is not null then
      raise exception 'focus session cannot reference a quest';
    end if;
  elsif (new.item_id is null) = (new.quest_id is null) then
    raise exception 'completion needs exactly one of item_id or quest_id';
  end if;

  if new.item_id is not null then
    select * into it from public.items i where i.id = new.item_id and i.user_id = new.user_id;
    if not found then
      raise exception 'item % does not belong to this user', new.item_id;
    end if;
  end if;

  if new.kind = 'penalty' then
    if it.id is null or it.repeat_days is null then
      raise exception 'penalty is only for habits';
    end if;
    if new.day not between current_date - 8 and current_date
       or new.day < (it.created_at at time zone 'utc')::date - 1
       or not (extract(dow from new.day)::smallint = any (it.repeat_days)) then
      raise exception 'penalty day % is not a missed habit day', new.day;
    end if;
    if new.xp <> -ceil(it.xp_reward / 2.0)::int or new.stat_bonus is not null then
      raise exception 'penalty must be half of the habit reward';
    end if;
    return new;
  end if;

  if new.day not between current_date - 1 and current_date + 1 then
    raise exception 'completion day % is out of range', new.day;
  end if;

  if new.kind = 'focus' then
    if new.xp <> new.minutes / 5 or new.stat_bonus is distinct from 1 or new.stat_type is null then
      raise exception 'focus reward must be 1 XP per 5 minutes and +1 stat';
    end if;
    if coalesce((
      select sum(c.minutes) from public.completions c
      where c.user_id = new.user_id and c.day = new.day and c.kind = 'focus'
    ), 0) + new.minutes > 600 then
      raise exception 'daily focus limit reached';
    end if;
  elsif new.item_id is not null then
    -- Задача или привычка: награда, характеристика и название — из самой задачи.
    new.xp := it.xp_reward;
    new.stat_type := it.stat_type;
    new.stat_bonus := it.stat_bonus;
    new.title := it.title;
    if it.repeat_days is null and exists (
      select 1 from public.completions c where c.item_id = it.id and c.kind = 'done'
    ) then
      raise exception 'one-off task already completed';
    end if;
  elsif new.quest_id = 'daily_bonus' then
    -- Бонус «все квесты дня»: только после трёх квестов за этот день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus') < 3 then
      raise exception 'all-quests bonus needs three quests first';
    end if;
    new.xp := all_quests_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  else
    -- Квест дня: фиксированная награда, не больше трёх в день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus') >= 3 then
      raise exception 'daily quest limit reached';
    end if;
    new.xp := quest_xp;
    new.stat_bonus := quest_bonus;
  end if;

  -- Дневной потолок опыта: сверх него запись сохраняется, но даёт 0 XP.
  select coalesce(sum(c.xp), 0) into earned from public.completions c
    where c.user_id = new.user_id and c.day = new.day and c.xp > 0;
  new.xp := greatest(0, least(new.xp, daily_cap - earned));
  return new;
end;
$$;

-- ---------- Лимит ИИ-чата, который нельзя сбросить ----------
-- Раньше лимит считали по chat_messages, а их пользователь может удалить
-- (кнопка «Очистить»). Теперь отдельный счётчик: клиент его только читает,
-- а списывает функция ниже — атомарно и ДО запроса к Gemini.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  used    int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
drop policy if exists "ai_usage_select" on public.ai_usage;
create policy "ai_usage_select" on public.ai_usage
  for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete on public.ai_usage from anon, authenticated;

-- Списать одно сообщение. Возвращает, сколько осталось; -1 — лимит исчерпан.
-- Лимит зашит здесь (CHAT_DAILY_LIMIT), чтобы его нельзя было передать с клиента.
create or replace function public.consume_ai_quota()
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  daily_limit constant int := 40;
  used_now int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  insert into public.ai_usage as u (user_id, day, used)
    values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set used = u.used + 1
    where u.used < daily_limit
  returning u.used into used_now;
  return case when used_now is null then -1 else daily_limit - used_now end;
end;
$$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;

-- ============================================================
--  ЭТАП 9: ЗАЩИТА ДАННЫХ (аудит безопасности, 2026-10)
--  Ограничения добавлены как NOT VALID: старые строки не проверяются,
--  поэтому миграция не упадёт на уже сохранённых данных. Новые записи —
--  проверяются. Лимиты с запасом над тем, что позволяет интерфейс.
-- ============================================================

-- ---------- Время сообщений чата ставит база ----------
-- Раньше created_at присылал запрос, и сообщение с датой из будущего навсегда
-- «прилипало» к концу истории. Теперь время всегда текущее; clock_timestamp()
-- растёт от строки к строке, поэтому ответ ИИ ложится после вопроса.
create or replace function public.chat_set_created_at()
returns trigger
language plpgsql
as $$
begin
  new.created_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists chat_set_created_at on public.chat_messages;
create trigger chat_set_created_at before insert on public.chat_messages
  for each row execute function public.chat_set_created_at();
update public.chat_messages set created_at = now() where created_at > now();

-- Задания от ИИ в чате: массив, не больше 5 штук и без мегабайтов внутри.
alter table public.chat_messages drop constraint if exists chat_tasks_valid;
alter table public.chat_messages add constraint chat_tasks_valid check (
  case
    when tasks is null then true
    when jsonb_typeof(tasks) <> 'array' then false
    else jsonb_array_length(tasks) <= 5 and octet_length(tasks::text) <= 4000
  end
) not valid;

-- ---------- Размеры полей ----------
-- Аватар и фон у гостя или без Storage хранятся как data URL
-- (до 512 КБ и 2 МБ файла, в base64 это примерно на треть больше).
alter table public.profiles drop constraint if exists profiles_name_length;
alter table public.profiles add constraint profiles_name_length
  check (name is null or char_length(name) <= 100) not valid;
alter table public.profiles drop constraint if exists profiles_avatar_length;
alter table public.profiles add constraint profiles_avatar_length
  check (avatar is null or octet_length(avatar) <= 1000000) not valid;
alter table public.profiles drop constraint if exists profiles_background_length;
alter table public.profiles add constraint profiles_background_length
  check (background is null or octet_length(background) <= 3000000) not valid;

alter table public.folders drop constraint if exists folders_name_length;
alter table public.folders add constraint folders_name_length
  check (char_length(name) between 1 and 500) not valid;
alter table public.folders drop constraint if exists folders_icon_length;
alter table public.folders add constraint folders_icon_length
  check (icon is null or char_length(icon) <= 32) not valid;

alter table public.items drop constraint if exists items_icon_length;
alter table public.items add constraint items_icon_length
  check (icon is null or char_length(icon) <= 32) not valid;
alter table public.items drop constraint if exists items_subtasks_size;
alter table public.items add constraint items_subtasks_size
  check (jsonb_typeof(subtasks) = 'array' and octet_length(subtasks::text) <= 100000) not valid;

-- ---------- Картинки в Storage ----------
-- Бакет принимает только обычные картинки до 5 МБ (как MAX_UPLOAD_BYTES и
-- IMAGE_TYPES в src/lib/imageUpload.js). SVG нельзя: в нём бывают скрипты,
-- а бакет публичный. Расширение файла тоже проверяем.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    update storage.buckets
      set file_size_limit = 5242880,
          allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
      where id = 'avatars';
    drop policy if exists "avatars_insert_own" on storage.objects;
    create policy "avatars_insert_own" on storage.objects for insert to authenticated
      with check (
        bucket_id = 'avatars'
        and (storage.foldername(name))[1] = auth.uid()::text
        and lower(storage.extension(name)) in ('jpg', 'png', 'webp', 'gif')
      );
  end if;
exception when others then
  raise notice 'Storage не настроен: %', sqlerrm;
end
$$;

-- ============================================================
--  ЭТАП 10: ГИД ДЛЯ НОВИЧКА
--  onboarded_at — когда пользователь прошёл или пропустил гид. Храним в базе,
--  чтобы гид не всплывал снова на другом устройстве.
-- ============================================================
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'onboarded_at'
  ) then
    alter table public.profiles add column onboarded_at timestamptz;
    -- Кто уже пользовался приложением до гида, тому его не показываем
    -- (пройти можно в настройках). Делаем один раз, при добавлении колонки.
    update public.profiles p set onboarded_at = now()
      where exists (select 1 from public.items i where i.user_id = p.id)
         or exists (select 1 from public.completions c where c.user_id = p.id);
  end if;
end
$$;
grant update (name, avatar, background, onboarded_at) on public.profiles to authenticated;

-- ============================================================
--  ЭТАП 11: ПЛАНЫ СТАЛИ ЗАДАЧАМИ
--  Вкладку «Планы» убрали: старые планы превращаем в обычные задачи.
--  Повторный запуск ничего не меняет (планов уже нет). Тип 'plan' в check
--  оставлен, чтобы старое приложение в открытой вкладке не ловило ошибку.
-- ============================================================
update public.items set type = 'task' where type = 'plan';

-- ============================================================
--  ЭТАП 12: СОБЫТИЯ КАЛЕНДАРЯ СТАЛИ ЗАДАЧАМИ С ДАТОЙ
--  due_date — день, на который запланирована задача; по нему её показывает календарь.
--  Старые события переезжают в items и удаляются из calendar_events в одной
--  команде: повторный запуск ничего не дублирует (событий уже нет).
--  Таблица calendar_events остаётся пустой, чтобы старая вкладка не ловила ошибку.
-- ============================================================
alter table public.items add column if not exists due_date date;
create index if not exists items_user_due_idx on public.items (user_id, due_date) where due_date is not null;

with moved as (
  delete from public.calendar_events returning *
)
insert into public.items (id, user_id, type, title, icon, completed, sort_order,
                          stat_type, stat_bonus, xp_reward, created_at, completed_at, due_date)
select id, user_id, 'task', text, '📅', completed, 0,
       'success', 1, 10, created_at, case when completed then created_at end, day
from moved
on conflict (id) do nothing;

-- ============================================================
--  ЭТАП 13: УДАЛЕНИЕ АККАУНТА
--  Пользователь сам удаляет аккаунт из настроек. Все таблицы ссылаются на
--  auth.users с on delete cascade, поэтому удаляется и всё остальное.
--  Файлы в Storage приложение удаляет само до вызова: SQL их не трогает.
-- ============================================================
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  -- Сначала выходим из отряда: отряд ссылается на капитана с on delete cascade,
  -- и удаление капитана стёрло бы весь отряд вместе с прогрессом остальных.
  -- leave_squad передаёт капитанство тому, кто в отряде дольше всех.
  -- (Функция описана ниже, в этапе 16: plpgsql ищет её только при вызове.)
  perform public.leave_squad();
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ============================================================
--  ЭТАП 14: ПОРЯДОК ЗАМЕТОК
--  Закреп и перетаскивание в «Идеях» сохраняются в базе, поэтому
--  порядок одинаковый на всех устройствах. Пустое значение — заметка
--  ещё без места (старые записи): такие показываются сверху.
-- ============================================================
alter table public.notes add column if not exists position integer;

-- ============================================================
--  ЭТАП 14: ПУШ-НАПОМИНАНИЯ (планировщик — отдельно, supabase/push.sql)
-- ============================================================
-- Шаг 1. Подписки браузеров на пуши: один «адрес» на браузер/телефон.
create table if not exists public.push_subscriptions (
  endpoint     text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  p256dh       text not null,
  auth         text not null,
  time_zone    text not null default 'UTC',
  last_morning date,
  last_evening date,
  created_at   timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
-- Человек видит и меняет только свои подписки. Сервер ходит ключом service_role и правила обходит.
drop policy if exists "push_subscriptions_own" on public.push_subscriptions;
create policy "push_subscriptions_own" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- ============================================================
--  ЭТАП 15: ДРУЗЬЯ (первая версия)
--  Друга добавляют по коду вида K7M-2QX или по ссылке с этим кодом.
--  Поиска по всем пользователям нет: так безопаснее для школьников.
--  Друг видит только цифры: имя, аватарку, уровень, серию и сколько дел сделано.
--  Названия задач другу не видны.
-- ============================================================

-- Код друга: 6 символов без похожих (нет 0/O, 1/I/L), через дефис.
create or replace function public.gen_friend_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
  bytes bytea;
begin
  loop
    -- Случайность — из gen_random_uuid() (криптостойкий генератор Postgres),
    -- а не из обычного random: его последовательность можно предсказать.
    -- Первые 6 байт UUID v4 полностью случайные.
    bytes := uuid_send(gen_random_uuid());
    code := '';
    for i in 0..5 loop
      code := code || substr(alphabet, 1 + get_byte(bytes, i) % length(alphabet), 1);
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
-- drop: дальше (этап 15.2) у функции меняются колонки, а create or replace
-- не умеет менять тип результата — без drop повторный запуск скрипта падал.
drop function if exists public.friends_overview();
create function public.friends_overview()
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

-- ============================================================
--  ЭТАП 15.2: «КРАСАВА» — ПОДБОДРИТЬ ДРУГА
--  Один огонёк от тебя другу в день. Друг видит его при входе и получает пуш.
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

-- Лента друзей: то же, что в этапе выше, плюс когда ты последний раз подбодрил друга.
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

-- ============================================================
--  ЭТАП 15.3: ДУЭЛЬ НЕДЕЛИ
--  Вызываешь друга: кто наберёт больше XP с понедельника по воскресенье.
--  Одна дуэль на пару в неделю. Счёт приложение считает само из активности.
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

-- ============================================================
--  ЭТАП 15.4: ИСПЫТАНИЕ ДРУГУ
--  Шлёшь другу задачу: «30 отжиманий сегодня». Друг принимает — у него появляется задача.
--  Выполнил — оба получают бонус +10 XP (у друга ещё и опыт за саму задачу).
-- ============================================================

create table if not exists public.challenges (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references auth.users (id) on delete cascade,
  to_user    uuid not null references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 80),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'done')),
  item_id    uuid,                     -- задача, которую принявший создал у себя
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index if not exists challenges_to_idx on public.challenges (to_user, status);
create index if not exists challenges_from_idx on public.challenges (from_user, status);

alter table public.challenges enable row level security;
drop policy if exists "challenges_read_own" on public.challenges;
create policy "challenges_read_own" on public.challenges
  for select using (auth.uid() = from_user or auth.uid() = to_user);
revoke insert, update, delete on public.challenges from anon, authenticated;
grant select on public.challenges to authenticated;

-- Бросить испытание другу. Не больше 3 неотвеченных одному другу — без спама.
create or replace function public.send_challenge(friend uuid, title text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  clean text := btrim(regexp_replace(coalesce(title, ''), '\s+', ' ', 'g'));
  new_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if char_length(clean) = 0 or char_length(clean) > 80 then raise exception 'bad_title'; end if;
  if not exists (
    select 1 from public.friendships
    where user_a = least(me, friend) and user_b = greatest(me, friend)
  ) then raise exception 'not_friends'; end if;
  if (select count(*) from public.challenges c
      where c.from_user = me and c.to_user = friend and c.status = 'pending') >= 3 then
    raise exception 'too_many_challenges';
  end if;
  insert into public.challenges (from_user, to_user, title) values (me, friend, clean)
    returning id into new_id;
  return new_id;
end;
$$;

-- Ответить на испытание: принять (с id созданной задачи) или отказаться.
create or replace function public.answer_challenge(challenge uuid, accept boolean, item uuid default null)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.challenges c
    set status = case when accept then 'accepted' else 'declined' end,
        item_id = case when accept then item else null end,
        updated_at = now()
    where c.id = challenge and c.to_user = auth.uid() and c.status = 'pending';
  if not found then raise exception 'challenge_not_found'; end if;
end;
$$;

-- Отметить испытание выполненным: задача испытания должна быть выполнена в журнале.
create or replace function public.finish_challenge(challenge uuid)
returns boolean
language plpgsql
security definer set search_path = public
as $$
begin
  update public.challenges c set status = 'done', updated_at = now()
    where c.id = challenge and c.to_user = auth.uid() and c.status = 'accepted'
      and exists (
        select 1 from public.completions x
        where x.user_id = auth.uid() and x.item_id = c.item_id and x.kind = 'done'
      );
  return found;
end;
$$;

revoke all on function public.send_challenge(uuid, text) from public, anon;
revoke all on function public.answer_challenge(uuid, boolean, uuid) from public, anon;
revoke all on function public.finish_challenge(uuid) from public, anon;
grant execute on function public.send_challenge(uuid, text) to authenticated;
grant execute on function public.answer_challenge(uuid, boolean, uuid) to authenticated;
grant execute on function public.finish_challenge(uuid) to authenticated;

-- Проверка журнала из этапа 8 — та же, плюс бонус за испытание (quest_id = 'challenge:<id>').
-- Бонусы испытаний не съедают лимит квестов дня.
create or replace function public.check_completion()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  it public.items%rowtype;
  daily_cap constant int := 400;   -- DAILY_XP_CAP
  quest_xp constant int := 15;     -- xp квеста (src/data/quests.js)
  quest_bonus constant int := 3;   -- statBonus квеста
  all_quests_xp constant int := 25; -- QUEST_ALL_BONUS_XP
  challenge_xp constant int := 10;  -- CHALLENGE_BONUS_XP (src/lib/challenges.js)
  earned int;
begin
  -- Все вставки одного пользователя — строго по очереди до конца транзакции.
  perform pg_advisory_xact_lock(hashtext('completions:' || new.user_id::text));

  if new.kind = 'focus' then
    if new.quest_id is not null then
      raise exception 'focus session cannot reference a quest';
    end if;
  elsif (new.item_id is null) = (new.quest_id is null) then
    raise exception 'completion needs exactly one of item_id or quest_id';
  end if;

  if new.item_id is not null then
    select * into it from public.items i where i.id = new.item_id and i.user_id = new.user_id;
    if not found then
      raise exception 'item % does not belong to this user', new.item_id;
    end if;
  end if;

  if new.kind = 'penalty' then
    if it.id is null or it.repeat_days is null then
      raise exception 'penalty is only for habits';
    end if;
    if new.day not between current_date - 8 and current_date
       or new.day < (it.created_at at time zone 'utc')::date - 1
       or not (extract(dow from new.day)::smallint = any (it.repeat_days)) then
      raise exception 'penalty day % is not a missed habit day', new.day;
    end if;
    if new.xp <> -ceil(it.xp_reward / 2.0)::int or new.stat_bonus is not null then
      raise exception 'penalty must be half of the habit reward';
    end if;
    return new;
  end if;

  if new.day not between current_date - 1 and current_date + 1 then
    raise exception 'completion day % is out of range', new.day;
  end if;

  if new.kind = 'focus' then
    if new.xp <> new.minutes / 5 or new.stat_bonus is distinct from 1 or new.stat_type is null then
      raise exception 'focus reward must be 1 XP per 5 minutes and +1 stat';
    end if;
    if coalesce((
      select sum(c.minutes) from public.completions c
      where c.user_id = new.user_id and c.day = new.day and c.kind = 'focus'
    ), 0) + new.minutes > 600 then
      raise exception 'daily focus limit reached';
    end if;
  elsif new.item_id is not null then
    -- Задача или привычка: награда, характеристика и название — из самой задачи.
    new.xp := it.xp_reward;
    new.stat_type := it.stat_type;
    new.stat_bonus := it.stat_bonus;
    new.title := it.title;
    if it.repeat_days is null and exists (
      select 1 from public.completions c where c.item_id = it.id and c.kind = 'done'
    ) then
      raise exception 'one-off task already completed';
    end if;
  elsif new.quest_id = 'daily_bonus' then
    -- Бонус «все квесты дня»: только после трёх квестов за этот день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%') < 3 then
      raise exception 'all-quests bonus needs three quests first';
    end if;
    new.xp := all_quests_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'challenge:%' then
    -- Бонус за испытание друга: только по выполненному испытанию, только его участникам, один раз.
    if not exists (
      select 1 from public.challenges ch
      where 'challenge:' || ch.id::text = new.quest_id and ch.status = 'done'
        and new.user_id in (ch.from_user, ch.to_user)
    ) then
      raise exception 'challenge is not completed';
    end if;
    if exists (select 1 from public.completions c where c.user_id = new.user_id and c.quest_id = new.quest_id) then
      raise exception 'challenge bonus already taken';
    end if;
    new.xp := challenge_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  else
    -- Квест дня: фиксированная награда, не больше трёх в день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%') >= 3 then
      raise exception 'daily quest limit reached';
    end if;
    new.xp := quest_xp;
    new.stat_bonus := quest_bonus;
  end if;

  -- Дневной потолок опыта: сверх него запись сохраняется, но даёт 0 XP.
  select coalesce(sum(c.xp), 0) into earned from public.completions c
    where c.user_id = new.user_id and c.day = new.day and c.xp > 0;
  new.xp := greatest(0, least(new.xp, daily_cap - earned));
  return new;
end;
$$;

-- ============================================================
--  ЭТАП 15.5: ПАРНЫЙ КВЕСТ ДНЯ
--  Выбираешь напарника из друзей. Когда вы выбрали друг друга, каждый день у вас общий квест:
--  каждый закрывает 3 дела. Сделали оба — по +30 XP. Не сделал один — бонуса нет ни у кого.
-- ============================================================

create table if not exists public.duo_partners (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  partner    uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now(),
  check (user_id <> partner)
);
create index if not exists duo_partners_partner_idx on public.duo_partners (partner);

alter table public.duo_partners enable row level security;
drop policy if exists "duo_partners_read_own" on public.duo_partners;
create policy "duo_partners_read_own" on public.duo_partners
  for select using (auth.uid() = user_id or auth.uid() = partner);
revoke insert, update, delete on public.duo_partners from anon, authenticated;
grant select on public.duo_partners to authenticated;

-- Выбрать напарника (null — никого).
create or replace function public.set_duo_partner(friend uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if friend is null then
    delete from public.duo_partners where user_id = me;
    return;
  end if;
  if not exists (
    select 1 from public.friendships
    where user_a = least(me, friend) and user_b = greatest(me, friend)
  ) then raise exception 'not_friends'; end if;
  insert into public.duo_partners (user_id, partner) values (me, friend)
    on conflict (user_id) do update set partner = excluded.partner, updated_at = now();
end;
$$;

-- Состояние парного квеста на день: кто напарник, взаимно ли, сколько дел у каждого.
create or replace function public.duo_status(day date)
returns table (partner uuid, partner_name text, mutual boolean, mine int, theirs int, chosen_by uuid[])
language sql
security definer set search_path = public
stable
as $$
  with me as (select auth.uid() as id),
  mine as (select p.partner from public.duo_partners p, me where p.user_id = me.id)
  select
    m.partner,
    pr.name,
    exists (select 1 from public.duo_partners q, me where q.user_id = m.partner and q.partner = me.id),
    (select count(*)::int from public.completions c, me
      where c.user_id = me.id and c.day = duo_status.day and c.kind = 'done' and c.item_id is not null),
    (select count(*)::int from public.completions c
      where c.user_id = m.partner and c.day = duo_status.day and c.kind = 'done' and c.item_id is not null),
    array(select q.user_id from public.duo_partners q, me where q.partner = me.id)
  from (select (select partner from mine) as partner) m
  left join public.profiles pr on pr.id = m.partner;
$$;

revoke all on function public.set_duo_partner(uuid) from public, anon;
revoke all on function public.duo_status(date) from public, anon;
grant execute on function public.set_duo_partner(uuid) to authenticated;
grant execute on function public.duo_status(date) to authenticated;

-- Проверка журнала — та же, что в этапе выше, плюс бонус парного квеста (quest_id = 'duo:<день>').
create or replace function public.check_completion()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  it public.items%rowtype;
  daily_cap constant int := 400;   -- DAILY_XP_CAP
  quest_xp constant int := 15;     -- xp квеста (src/data/quests.js)
  quest_bonus constant int := 3;   -- statBonus квеста
  all_quests_xp constant int := 25; -- QUEST_ALL_BONUS_XP
  challenge_xp constant int := 10;  -- CHALLENGE_BONUS_XP (src/lib/challenges.js)
  duo_xp constant int := 30;        -- DUO_BONUS_XP (src/lib/duo.js)
  duo_target constant int := 3;     -- DUO_TARGET: дел у каждого
  mate uuid;
  earned int;
begin
  -- Все вставки одного пользователя — строго по очереди до конца транзакции.
  perform pg_advisory_xact_lock(hashtext('completions:' || new.user_id::text));

  if new.kind = 'focus' then
    if new.quest_id is not null then
      raise exception 'focus session cannot reference a quest';
    end if;
  elsif (new.item_id is null) = (new.quest_id is null) then
    raise exception 'completion needs exactly one of item_id or quest_id';
  end if;

  if new.item_id is not null then
    select * into it from public.items i where i.id = new.item_id and i.user_id = new.user_id;
    if not found then
      raise exception 'item % does not belong to this user', new.item_id;
    end if;
  end if;

  if new.kind = 'penalty' then
    if it.id is null or it.repeat_days is null then
      raise exception 'penalty is only for habits';
    end if;
    if new.day not between current_date - 8 and current_date
       or new.day < (it.created_at at time zone 'utc')::date - 1
       or not (extract(dow from new.day)::smallint = any (it.repeat_days)) then
      raise exception 'penalty day % is not a missed habit day', new.day;
    end if;
    if new.xp <> -ceil(it.xp_reward / 2.0)::int or new.stat_bonus is not null then
      raise exception 'penalty must be half of the habit reward';
    end if;
    return new;
  end if;

  if new.day not between current_date - 1 and current_date + 1 then
    raise exception 'completion day % is out of range', new.day;
  end if;

  if new.kind = 'focus' then
    if new.xp <> new.minutes / 5 or new.stat_bonus is distinct from 1 or new.stat_type is null then
      raise exception 'focus reward must be 1 XP per 5 minutes and +1 stat';
    end if;
    if coalesce((
      select sum(c.minutes) from public.completions c
      where c.user_id = new.user_id and c.day = new.day and c.kind = 'focus'
    ), 0) + new.minutes > 600 then
      raise exception 'daily focus limit reached';
    end if;
  elsif new.item_id is not null then
    -- Задача или привычка: награда, характеристика и название — из самой задачи.
    new.xp := it.xp_reward;
    new.stat_type := it.stat_type;
    new.stat_bonus := it.stat_bonus;
    new.title := it.title;
    if it.repeat_days is null and exists (
      select 1 from public.completions c where c.item_id = it.id and c.kind = 'done'
    ) then
      raise exception 'one-off task already completed';
    end if;
  elsif new.quest_id = 'daily_bonus' then
    -- Бонус «все квесты дня»: только после трёх квестов за этот день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%' and c.quest_id not like 'duo:%') < 3 then
      raise exception 'all-quests bonus needs three quests first';
    end if;
    new.xp := all_quests_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'duo:%' then
    -- Парный квест дня: напарники выбрали друг друга, и каждый закрыл duo_target дел за этот день.
    if new.quest_id <> 'duo:' || new.day::text then raise exception 'duo quest must match its day'; end if;
    select p.partner into mate from public.duo_partners p
      where p.user_id = new.user_id
        and exists (select 1 from public.duo_partners q where q.user_id = p.partner and q.partner = new.user_id);
    if mate is null then raise exception 'no mutual duo partner'; end if;
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day and c.kind = 'done' and c.item_id is not null) < duo_target
       or (select count(*) from public.completions c
        where c.user_id = mate and c.day = new.day and c.kind = 'done' and c.item_id is not null) < duo_target then
      raise exception 'duo quest is not finished';
    end if;
    new.xp := duo_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'challenge:%' then
    -- Бонус за испытание друга: только по выполненному испытанию, только его участникам, один раз.
    if not exists (
      select 1 from public.challenges ch
      where 'challenge:' || ch.id::text = new.quest_id and ch.status = 'done'
        and new.user_id in (ch.from_user, ch.to_user)
    ) then
      raise exception 'challenge is not completed';
    end if;
    if exists (select 1 from public.completions c where c.user_id = new.user_id and c.quest_id = new.quest_id) then
      raise exception 'challenge bonus already taken';
    end if;
    new.xp := challenge_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  else
    -- Квест дня: фиксированная награда, не больше трёх в день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%' and c.quest_id not like 'duo:%') >= 3 then
      raise exception 'daily quest limit reached';
    end if;
    new.xp := quest_xp;
    new.stat_bonus := quest_bonus;
  end if;

  -- Дневной потолок опыта: сверх него запись сохраняется, но даёт 0 XP.
  select coalesce(sum(c.xp), 0) into earned from public.completions c
    where c.user_id = new.user_id and c.day = new.day and c.xp > 0;
  new.xp := greatest(0, least(new.xp, daily_cap - earned));
  return new;
end;
$$;

-- ============================================================
--  ЭТАП 16: ЛИГИ НЕДЕЛИ
--  Вместо мирового рейтинга: каждую неделю ты в группе до 30 человек своей лиги.
--  Лиги: 0 Бронза, 1 Серебро, 2 Золото, 3 Изумруд, 4 Алмаз.
--  В группу попадаешь, как только набрал первый XP за неделю.
--  В зачёт лиги идёт не больше 200 XP в день: важна регулярность, а не один марафон.
--  В конце недели верхние (до 5) поднимаются, нижние (до 5) и те, у кого 0 XP, опускаются.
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
  -- Только текущая неделя пользователя. Прошлую неделю можно было «догнать»
  -- задним числом: вход в уже закончившуюся лигу (часто в пустую группу,
  -- где ты первый) давал повышение. ±1 день — запас на часовые пояса:
  -- в понедельник по UTC у кого-то ещё воскресенье, и наоборот.
  if week is null or extract(isodow from week) <> 1
     or week < date_trunc('week', current_date - 1)::date
     or week > date_trunc('week', current_date + 1)::date then
    raise exception 'bad_week';
  end if;

  -- Две вкладки входят в лигу одновременно: без очереди обе не находили себя
  -- и обе могли создать новую группу, одна из которых оставалась пустой.
  perform pg_advisory_xact_lock(hashtext('league_user:' || me::text || ':' || week::text));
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

-- ============================================================
--  ЭТАП 17: БЫСТРЫЕ ФРАЗЫ ДРУГУ
--  Вместо одного огонька можно выбрать фразу. По-прежнему одна в день каждому другу.
-- ============================================================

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
  -- Список совпадает с src/lib/phrases.js
  if emoji is null or emoji not in ('🔥', '💪', '👏', '⚡', '👀', '🤝') then emoji := '🔥'; end if;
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

revoke all on function public.send_cheer(uuid, date, text) from public, anon;
grant execute on function public.send_cheer(uuid, date, text) to authenticated;

-- ============================================================
--  ЭТАП 18: ОТРЯДЫ
--  Отряд — до 5 друзей. Цель на неделю: вместе набрать 250 XP на каждого участника.
--  Дошли до цели — каждый забирает +50 XP. Звать в отряд можно только друзей.
-- ============================================================

create table if not exists public.squads (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 30),
  owner      uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Один отряд на человека.
create table if not exists public.squad_members (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  squad_id  uuid not null references public.squads (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index if not exists squad_members_squad_idx on public.squad_members (squad_id);

create table if not exists public.squad_invites (
  squad_id   uuid not null references public.squads (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  invited_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (squad_id, user_id)
);
create index if not exists squad_invites_user_idx on public.squad_invites (user_id);

alter table public.squads enable row level security;
alter table public.squad_members enable row level security;
alter table public.squad_invites enable row level security;
-- Читать и писать — только через функции ниже.
revoke all on public.squads from anon, authenticated;
revoke all on public.squad_members from anon, authenticated;
revoke all on public.squad_invites from anon, authenticated;

-- XP отряда за неделю: всё, что участники набрали с понедельника (бонус отряда не считается).
create or replace function public.squad_week_xp(sq uuid, week date)
returns integer
language sql
security definer set search_path = public
stable
as $$
  select coalesce(sum(c.xp), 0)::int
  from public.completions c
  join public.squad_members m on m.user_id = c.user_id and m.squad_id = sq
  where c.xp > 0 and c.day between week and week + 6
    and (c.quest_id is null or c.quest_id not like 'squad:%');
$$;

create or replace function public.create_squad(name text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  sid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  name := btrim(coalesce(name, ''));
  if char_length(name) not between 1 and 30 then raise exception 'bad_name'; end if;
  if exists (select 1 from public.squad_members where user_id = me) then raise exception 'already_in_squad'; end if;
  insert into public.squads (name, owner) values (create_squad.name, me) returning id into sid;
  insert into public.squad_members (user_id, squad_id) values (me, sid);
  delete from public.squad_invites where user_id = me;
  return sid;
end;
$$;

create or replace function public.invite_to_squad(friend uuid)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  sid uuid;
  inserted int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select squad_id into sid from public.squad_members where user_id = me;
  if sid is null then raise exception 'not_in_squad'; end if;
  if not exists (
    select 1 from public.friendships
    where user_a = least(me, friend) and user_b = greatest(me, friend)
  ) then raise exception 'not_friends'; end if;
  if exists (select 1 from public.squad_members where user_id = friend) then raise exception 'friend_in_squad'; end if;
  if (select count(*) from public.squad_members where squad_id = sid) >= 5 then raise exception 'squad_full'; end if;
  insert into public.squad_invites (squad_id, user_id, invited_by) values (sid, friend, me) on conflict do nothing;
  get diagnostics inserted = row_count;
  return inserted > 0;
end;
$$;

create or replace function public.answer_squad_invite(squad uuid, accept boolean)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.squad_invites where squad_id = squad and user_id = me) then
    raise exception 'no_invite';
  end if;
  if not accept then
    delete from public.squad_invites where squad_id = squad and user_id = me;
    return false;
  end if;
  if exists (select 1 from public.squad_members where user_id = me) then raise exception 'already_in_squad'; end if;
  -- Очередь на отряд: двое не займут последнее место одновременно.
  perform pg_advisory_xact_lock(hashtext('squad:' || squad::text));
  if (select count(*) from public.squad_members where squad_id = squad) >= 5 then raise exception 'squad_full'; end if;
  insert into public.squad_members (user_id, squad_id) values (me, squad);
  delete from public.squad_invites where user_id = me;
  return true;
end;
$$;

create or replace function public.leave_squad()
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  sid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select squad_id into sid from public.squad_members where user_id = me;
  if sid is null then return; end if;
  -- Та же очередь, что у вступления: двое не уйдут одновременно так,
  -- что отряд останется без капитана или пустым, но не удалённым.
  perform pg_advisory_xact_lock(hashtext('squad:' || sid::text));
  delete from public.squad_members where user_id = me and squad_id = sid;
  if not found then return; end if;
  if not exists (select 1 from public.squad_members where squad_id = sid) then
    delete from public.squads where id = sid;
  else
    -- Ушёл капитан — капитаном становится тот, кто в отряде дольше всех.
    update public.squads set owner = (
      select m.user_id from public.squad_members m where m.squad_id = sid order by m.joined_at limit 1
    ) where id = sid and owner = me;
  end if;
end;
$$;

-- Всё для экрана: мой отряд (участники и их XP за неделю), приглашения мне и мои исходящие.
create or replace function public.squad_status(week date)
returns jsonb
language plpgsql
security definer set search_path = public
stable
as $$
declare
  me uuid := auth.uid();
  sid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if week is null or extract(isodow from week) <> 1
     or week < current_date - 7 or week > current_date + 1 then
    raise exception 'bad_week';
  end if;
  select squad_id into sid from public.squad_members where user_id = me;
  return jsonb_build_object(
    'squad', (
      select jsonb_build_object('id', s.id, 'name', s.name, 'owner', s.owner)
      from public.squads s where s.id = sid
    ),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.user_id, 'name', p.name, 'avatar', p.avatar,
        'xp', (select coalesce(sum(c.xp), 0) from public.completions c
               where c.user_id = m.user_id and c.xp > 0 and c.day between week and week + 6
                 and (c.quest_id is null or c.quest_id not like 'squad:%'))
      ) order by m.joined_at)
      from public.squad_members m left join public.profiles p on p.id = m.user_id
      where m.squad_id = sid
    ), '[]'::jsonb),
    'invited', coalesce((
      select jsonb_agg(i.user_id) from public.squad_invites i where i.squad_id = sid
    ), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object('squad', s.id, 'name', s.name, 'from', p.name) order by i.created_at)
      from public.squad_invites i
      join public.squads s on s.id = i.squad_id
      left join public.profiles p on p.id = i.invited_by
      where i.user_id = me
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.squad_week_xp(uuid, date) from public, anon, authenticated;
revoke all on function public.create_squad(text) from public, anon;
revoke all on function public.invite_to_squad(uuid) from public, anon;
revoke all on function public.answer_squad_invite(uuid, boolean) from public, anon;
revoke all on function public.leave_squad() from public, anon;
revoke all on function public.squad_status(date) from public, anon;
grant execute on function public.create_squad(text) to authenticated;
grant execute on function public.invite_to_squad(uuid) to authenticated;
grant execute on function public.answer_squad_invite(uuid, boolean) to authenticated;
grant execute on function public.leave_squad() to authenticated;
grant execute on function public.squad_status(date) to authenticated;

-- Проверка выполнений: всё как в этапе выше, плюс бонус отряда (quest_id 'squad:<понедельник>').
create or replace function public.check_completion()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  it public.items%rowtype;
  daily_cap constant int := 400;   -- DAILY_XP_CAP
  quest_xp constant int := 15;     -- xp квеста (src/data/quests.js)
  quest_bonus constant int := 3;   -- statBonus квеста
  all_quests_xp constant int := 25; -- QUEST_ALL_BONUS_XP
  challenge_xp constant int := 10;  -- CHALLENGE_BONUS_XP (src/lib/challenges.js)
  duo_xp constant int := 30;        -- DUO_BONUS_XP (src/lib/duo.js)
  duo_target constant int := 3;     -- DUO_TARGET: дел у каждого
  squad_xp constant int := 50;      -- SQUAD_BONUS_XP (src/lib/squads.js)
  squad_per_member constant int := 250; -- SQUAD_TARGET_PER_MEMBER
  sq uuid;
  wk date;
  mate uuid;
  earned int;
begin
  -- Все вставки одного пользователя — строго по очереди до конца транзакции.
  perform pg_advisory_xact_lock(hashtext('completions:' || new.user_id::text));

  if new.kind = 'focus' then
    if new.quest_id is not null then
      raise exception 'focus session cannot reference a quest';
    end if;
  elsif (new.item_id is null) = (new.quest_id is null) then
    raise exception 'completion needs exactly one of item_id or quest_id';
  end if;

  if new.item_id is not null then
    select * into it from public.items i where i.id = new.item_id and i.user_id = new.user_id;
    if not found then
      raise exception 'item % does not belong to this user', new.item_id;
    end if;
  end if;

  if new.kind = 'penalty' then
    if it.id is null or it.repeat_days is null then
      raise exception 'penalty is only for habits';
    end if;
    if new.day not between current_date - 8 and current_date
       or new.day < (it.created_at at time zone 'utc')::date - 1
       or not (extract(dow from new.day)::smallint = any (it.repeat_days)) then
      raise exception 'penalty day % is not a missed habit day', new.day;
    end if;
    if new.xp <> -ceil(it.xp_reward / 2.0)::int or new.stat_bonus is not null then
      raise exception 'penalty must be half of the habit reward';
    end if;
    return new;
  end if;

  if new.day not between current_date - 1 and current_date + 1 then
    raise exception 'completion day % is out of range', new.day;
  end if;

  if new.kind = 'focus' then
    if new.xp <> new.minutes / 5 or new.stat_bonus is distinct from 1 or new.stat_type is null then
      raise exception 'focus reward must be 1 XP per 5 minutes and +1 stat';
    end if;
    if coalesce((
      select sum(c.minutes) from public.completions c
      where c.user_id = new.user_id and c.day = new.day and c.kind = 'focus'
    ), 0) + new.minutes > 600 then
      raise exception 'daily focus limit reached';
    end if;
  elsif new.item_id is not null then
    -- Задача или привычка: награда, характеристика и название — из самой задачи.
    new.xp := it.xp_reward;
    new.stat_type := it.stat_type;
    new.stat_bonus := it.stat_bonus;
    new.title := it.title;
    if it.repeat_days is null and exists (
      select 1 from public.completions c where c.item_id = it.id and c.kind = 'done'
    ) then
      raise exception 'one-off task already completed';
    end if;
  elsif new.quest_id = 'daily_bonus' then
    -- Бонус «все квесты дня»: только после трёх квестов за этот день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%' and c.quest_id not like 'duo:%' and c.quest_id not like 'squad:%') < 3 then
      raise exception 'all-quests bonus needs three quests first';
    end if;
    new.xp := all_quests_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'duo:%' then
    -- Парный квест дня: напарники выбрали друг друга, и каждый закрыл duo_target дел за этот день.
    if new.quest_id <> 'duo:' || new.day::text then raise exception 'duo quest must match its day'; end if;
    select p.partner into mate from public.duo_partners p
      where p.user_id = new.user_id
        and exists (select 1 from public.duo_partners q where q.user_id = p.partner and q.partner = new.user_id);
    if mate is null then raise exception 'no mutual duo partner'; end if;
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day and c.kind = 'done' and c.item_id is not null) < duo_target
       or (select count(*) from public.completions c
        where c.user_id = mate and c.day = new.day and c.kind = 'done' and c.item_id is not null) < duo_target then
      raise exception 'duo quest is not finished';
    end if;
    new.xp := duo_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'squad:%' then
    -- Цель отряда на неделю: отряд из 2+ человек вместе набрал squad_per_member XP на каждого.
    wk := date_trunc('week', new.day)::date;
    if new.quest_id <> 'squad:' || wk::text then raise exception 'squad quest must match its week'; end if;
    select m.squad_id into sq from public.squad_members m where m.user_id = new.user_id;
    if sq is null then raise exception 'not in a squad'; end if;
    if exists (select 1 from public.completions c where c.user_id = new.user_id and c.quest_id = new.quest_id) then
      raise exception 'squad bonus already taken';
    end if;
    if (select count(*) from public.squad_members m where m.squad_id = sq) < 2
       or public.squad_week_xp(sq, wk) < squad_per_member * (select count(*) from public.squad_members m where m.squad_id = sq) then
      raise exception 'squad goal is not reached';
    end if;
    new.xp := squad_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'challenge:%' then
    -- Бонус за испытание друга: только по выполненному испытанию, только его участникам, один раз.
    if not exists (
      select 1 from public.challenges ch
      where 'challenge:' || ch.id::text = new.quest_id and ch.status = 'done'
        and new.user_id in (ch.from_user, ch.to_user)
    ) then
      raise exception 'challenge is not completed';
    end if;
    if exists (select 1 from public.completions c where c.user_id = new.user_id and c.quest_id = new.quest_id) then
      raise exception 'challenge bonus already taken';
    end if;
    new.xp := challenge_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  else
    -- Квест дня: фиксированная награда, не больше трёх в день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%' and c.quest_id not like 'duo:%' and c.quest_id not like 'squad:%') >= 3 then
      raise exception 'daily quest limit reached';
    end if;
    new.xp := quest_xp;
    new.stat_bonus := quest_bonus;
  end if;

  -- Дневной потолок опыта: сверх него запись сохраняется, но даёт 0 XP.
  select coalesce(sum(c.xp), 0) into earned from public.completions c
    where c.user_id = new.user_id and c.day = new.day and c.xp > 0;
  new.xp := greatest(0, least(new.xp, daily_cap - earned));
  return new;
end;
$$;
-- ============================================================
--  ЭТАП 17: НАГРАДА ЗА ПРИГЛАШЁННОГО ДРУГА
--  Новичок добавил друга по коду в первые 3 дня после регистрации — значит, его пригласили.
--  Когда новичок сделает первые 3 дела, пригласивший получает 100 XP, новичок 50 XP.
--  Пригласить с наградой можно до 20 человек (от фермы фейков).
-- ============================================================

create table if not exists public.referrals (
  invitee    uuid primary key references auth.users (id) on delete cascade,
  inviter    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (invitee <> inviter)
);
create index if not exists referrals_inviter_idx on public.referrals (inviter);
alter table public.referrals enable row level security;
-- Напрямую не читается: всё через referral_status.
revoke all on public.referrals from anon, authenticated;

-- Добавить друга по коду — как раньше, плюс запоминаем приглашение для новичка.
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

  -- Приглашение: я новичок (аккаунту меньше 3 дней), меня ещё никто не приглашал,
  -- я сам не приглашал этого друга, и у него меньше 20 приглашённых.
  if (select u.created_at from auth.users u where u.id = me) > now() - interval '3 days'
     and not exists (select 1 from public.referrals r where r.invitee = friend.id and r.inviter = me)
     and (select count(*) from public.referrals r where r.inviter = friend.id) < 20 then
    insert into public.referrals (invitee, inviter) values (me, friend.id) on conflict do nothing;
  end if;

  return json_build_object('id', friend.id, 'name', friend.name, 'avatar', friend.avatar);
end;
$$;

-- Мои приглашения: кого я привёл и кто привёл меня, со счётчиком первых дел новичка.
-- → { invited: [{id, name, avatar, deeds}], inviter: {id, name, avatar, deeds} | null }
create or replace function public.referral_status()
returns jsonb
language sql
security definer set search_path = public
stable
as $$
  with deeds as (
    select r.invitee, r.inviter, least(3, (
      select count(*) from public.completions c
      where c.user_id = r.invitee and c.kind = 'done' and c.item_id is not null
    ))::int as n
    from public.referrals r
    where auth.uid() is not null and (r.inviter = auth.uid() or r.invitee = auth.uid())
  )
  select jsonb_build_object(
    'invited', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.invitee, 'name', p.name, 'avatar', p.avatar, 'deeds', d.n) order by p.name)
      from deeds d left join public.profiles p on p.id = d.invitee
      where d.inviter = auth.uid()
    ), '[]'::jsonb),
    'inviter', (
      select jsonb_build_object('id', d.inviter, 'name', p.name, 'avatar', p.avatar, 'deeds', d.n)
      from deeds d left join public.profiles p on p.id = d.inviter
      where d.invitee = auth.uid()
    )
  );
$$;

-- Проверка выполнений: всё как в этапе выше, плюс награда за приглашение (quest_id 'invite:<id новичка>').
-- Когда запись реально пришла в базу (ставит триггер, клиент не задаёт).
-- По ней ограничивается частота фокус-сессий.
alter table public.completions add column if not exists inserted_at timestamptz not null default now();
create index if not exists completions_user_inserted_idx on public.completions (user_id, inserted_at);

create or replace function public.check_completion()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  it public.items%rowtype;
  daily_cap constant int := 400;   -- DAILY_XP_CAP
  quest_xp constant int := 15;     -- xp квеста (src/data/quests.js)
  quest_bonus constant int := 3;   -- statBonus квеста
  all_quests_xp constant int := 25; -- QUEST_ALL_BONUS_XP
  challenge_xp constant int := 10;  -- CHALLENGE_BONUS_XP (src/lib/challenges.js)
  duo_xp constant int := 30;        -- DUO_BONUS_XP (src/lib/duo.js)
  duo_target constant int := 3;     -- DUO_TARGET: дел у каждого
  squad_xp constant int := 50;      -- SQUAD_BONUS_XP (src/lib/squads.js)
  squad_per_member constant int := 250; -- SQUAD_TARGET_PER_MEMBER
  inviter_xp constant int := 100;   -- REFERRAL_INVITER_XP (src/lib/referrals.js)
  invitee_xp constant int := 50;    -- REFERRAL_INVITEE_XP
  invite_target constant int := 3;  -- REFERRAL_TARGET: первых дел у новичка
  ref public.referrals%rowtype;
  sq uuid;
  wk date;
  mate uuid;
  earned int;
begin
  -- Все вставки одного пользователя — строго по очереди до конца транзакции.
  perform pg_advisory_xact_lock(hashtext('completions:' || new.user_id::text));

  -- Время записи ставит сервер. Время выполнения — от клиента (фокус пишется
  -- по окончании таймера, вкладка могла спать), но не из будущего и не старше
  -- 36 часов. Штрафы относятся к прошлым дням — их время не трогаем.
  new.inserted_at := now();
  if new.kind <> 'penalty' then
    new.completed_at := least(greatest(coalesce(new.completed_at, now()), now() - interval '36 hours'), now());
  end if;

  if new.kind = 'focus' then
    if new.quest_id is not null then
      raise exception 'focus session cannot reference a quest';
    end if;
  elsif (new.item_id is null) = (new.quest_id is null) then
    raise exception 'completion needs exactly one of item_id or quest_id';
  end if;

  if new.item_id is not null then
    select * into it from public.items i where i.id = new.item_id and i.user_id = new.user_id;
    if not found then
      raise exception 'item % does not belong to this user', new.item_id;
    end if;
  end if;

  if new.kind = 'penalty' then
    if it.id is null or it.repeat_days is null then
      raise exception 'penalty is only for habits';
    end if;
    if new.day not between current_date - 8 and current_date
       or new.day < (it.created_at at time zone 'utc')::date - 1
       or not (extract(dow from new.day)::smallint = any (it.repeat_days)) then
      raise exception 'penalty day % is not a missed habit day', new.day;
    end if;
    if new.xp <> -ceil(it.xp_reward / 2.0)::int or new.stat_bonus is not null then
      raise exception 'penalty must be half of the habit reward';
    end if;
    return new;
  end if;

  if new.day not between current_date - 1 and current_date + 1 then
    raise exception 'completion day % is out of range', new.day;
  end if;

  if new.kind = 'focus' then
    -- Фокус нельзя «нарисовать» мгновенно: сессии идут одна за другой, поэтому
    -- за любой час реального времени записывается не больше часа фокуса плюс
    -- одна самая длинная сессия (90 мин), начатая раньше. Раньше можно было
    -- сразу вставить 600 минут и получить дневной максимум за секунду.
    if coalesce((
      select sum(c.minutes) from public.completions c
      where c.user_id = new.user_id and c.kind = 'focus' and c.inserted_at > now() - interval '60 minutes'
    ), 0) + new.minutes > 60 + 90 then
      raise exception 'focus sessions are too frequent';
    end if;
    if new.xp <> new.minutes / 5 or new.stat_bonus is distinct from 1 or new.stat_type is null then
      raise exception 'focus reward must be 1 XP per 5 minutes and +1 stat';
    end if;
    if coalesce((
      select sum(c.minutes) from public.completions c
      where c.user_id = new.user_id and c.day = new.day and c.kind = 'focus'
    ), 0) + new.minutes > 600 then
      raise exception 'daily focus limit reached';
    end if;
  elsif new.item_id is not null then
    -- Задача или привычка: награда, характеристика и название — из самой задачи.
    -- Цель даёт в 2,5 раза больше (GOAL_XP_MULTIPLIER в src/lib/gameRules.js): 25 / 50 / 100.
    -- Раньше база писала базовую награду, и после перезагрузки цель теряла 60% опыта.
    new.xp := case when it.type = 'goal' then round(it.xp_reward * 2.5)::int else it.xp_reward end;
    new.stat_type := it.stat_type;
    new.stat_bonus := it.stat_bonus;
    new.title := it.title;
    if it.repeat_days is null and exists (
      select 1 from public.completions c where c.item_id = it.id and c.kind = 'done'
    ) then
      raise exception 'one-off task already completed';
    end if;
  elsif new.quest_id = 'daily_bonus' then
    -- Бонус «все квесты дня»: только после трёх квестов за этот день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%' and c.quest_id not like 'duo:%' and c.quest_id not like 'squad:%' and c.quest_id not like 'invite:%') < 3 then
      raise exception 'all-quests bonus needs three quests first';
    end if;
    new.xp := all_quests_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'duo:%' then
    -- Парный квест дня: напарники выбрали друг друга, и каждый закрыл duo_target дел за этот день.
    if new.quest_id <> 'duo:' || new.day::text then raise exception 'duo quest must match its day'; end if;
    select p.partner into mate from public.duo_partners p
      where p.user_id = new.user_id
        and exists (select 1 from public.duo_partners q where q.user_id = p.partner and q.partner = new.user_id);
    if mate is null then raise exception 'no mutual duo partner'; end if;
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day and c.kind = 'done' and c.item_id is not null) < duo_target
       or (select count(*) from public.completions c
        where c.user_id = mate and c.day = new.day and c.kind = 'done' and c.item_id is not null) < duo_target then
      raise exception 'duo quest is not finished';
    end if;
    new.xp := duo_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'squad:%' then
    -- Цель отряда на неделю: отряд из 2+ человек вместе набрал squad_per_member XP на каждого.
    wk := date_trunc('week', new.day)::date;
    if new.quest_id <> 'squad:' || wk::text then raise exception 'squad quest must match its week'; end if;
    select m.squad_id into sq from public.squad_members m where m.user_id = new.user_id;
    if sq is null then raise exception 'not in a squad'; end if;
    if exists (select 1 from public.completions c where c.user_id = new.user_id and c.quest_id = new.quest_id) then
      raise exception 'squad bonus already taken';
    end if;
    if (select count(*) from public.squad_members m where m.squad_id = sq) < 2
       or public.squad_week_xp(sq, wk) < squad_per_member * (select count(*) from public.squad_members m where m.squad_id = sq) then
      raise exception 'squad goal is not reached';
    end if;
    new.xp := squad_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'invite:%' then
    -- Награда за приглашённого друга: новичок сделал первые invite_target дел.
    -- Пригласивший получает inviter_xp, новичок invitee_xp, каждый один раз.
    select * into ref from public.referrals r
      where 'invite:' || r.invitee::text = new.quest_id and new.user_id in (r.inviter, r.invitee);
    if not found then raise exception 'referral not found'; end if;
    if exists (select 1 from public.completions c where c.user_id = new.user_id and c.quest_id = new.quest_id) then
      raise exception 'referral bonus already taken';
    end if;
    if (select count(*) from public.completions c
        where c.user_id = ref.invitee and c.kind = 'done' and c.item_id is not null) < invite_target then
      raise exception 'referral goal is not reached';
    end if;
    new.xp := case when new.user_id = ref.inviter then inviter_xp else invitee_xp end;
    new.stat_type := null;
    new.stat_bonus := null;
  elsif new.quest_id like 'challenge:%' then
    -- Бонус за испытание друга: только по выполненному испытанию, только его участникам, один раз.
    if not exists (
      select 1 from public.challenges ch
      where 'challenge:' || ch.id::text = new.quest_id and ch.status = 'done'
        and new.user_id in (ch.from_user, ch.to_user)
    ) then
      raise exception 'challenge is not completed';
    end if;
    if exists (select 1 from public.completions c where c.user_id = new.user_id and c.quest_id = new.quest_id) then
      raise exception 'challenge bonus already taken';
    end if;
    new.xp := challenge_xp;
    new.stat_type := null;
    new.stat_bonus := null;
  else
    -- Квест дня: фиксированная награда, не больше трёх в день.
    if (select count(*) from public.completions c
        where c.user_id = new.user_id and c.day = new.day
          and c.quest_id is not null and c.quest_id <> 'daily_bonus'
          and c.quest_id not like 'challenge:%' and c.quest_id not like 'duo:%' and c.quest_id not like 'squad:%' and c.quest_id not like 'invite:%') >= 3 then
      raise exception 'daily quest limit reached';
    end if;
    new.xp := quest_xp;
    new.stat_bonus := quest_bonus;
  end if;

  -- Дневной потолок опыта: сверх него запись сохраняется, но даёт 0 XP.
  select coalesce(sum(c.xp), 0) into earned from public.completions c
    where c.user_id = new.user_id and c.day = new.day and c.xp > 0;
  new.xp := greatest(0, least(new.xp, daily_cap - earned));
  return new;
end;
$$;

revoke all on function public.add_friend(text) from public, anon;
revoke all on function public.referral_status() from public, anon;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.referral_status() to authenticated;

-- ============================================================
--  ЭТАП 19: ИСПРАВЛЕНИЯ ПО АУДИТУ (2026-11)
--  Защита от накрутки и утечек, чистка при удалении друга, сброс данных
--  с новыми таблицами. Повторный запуск безопасен.
-- ============================================================

-- ---------- Аватарка: только своя картинка, без внешних ссылок ----------
-- Аватарку видят друзья и до 29 незнакомцев в лиге. Ссылка на чужой сервер
-- собирала бы их IP-адреса, а мегабайтная строка тормозила бы таблицу лиги.
-- Можно: готовые /icon/…, свой файл в Storage (папка с id владельца) или
-- небольшая картинка data:image (запасной путь, если Storage недоступен).
-- Путь «свой сайт» — ровно один слэш в начале: «//evil.com/x.png» браузер читает
-- как ссылку на чужой сервер (протокол берётся от страницы), её не пускаем.
update public.profiles p set avatar = null
where avatar is not null and not (
  avatar ~ '^/[A-Za-z0-9_.-][A-Za-z0-9_./-]{0,199}$'
  or avatar ~ ('^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/avatars/' || p.id::text || '/[A-Za-z0-9._-]{1,120}$')
  or (avatar ~ '^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$' and octet_length(avatar) <= 750000)
);
alter table public.profiles drop constraint if exists profiles_avatar_safe;
alter table public.profiles add constraint profiles_avatar_safe check (
  avatar is null
  or avatar ~ '^/[A-Za-z0-9_.-][A-Za-z0-9_./-]{0,199}$'
  or avatar ~ ('^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/avatars/' || id::text || '/[A-Za-z0-9._-]{1,120}$')
  or (avatar ~ '^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$' and octet_length(avatar) <= 750000)
);

-- ---------- Пуш-подписки: только настоящие сервисы пушей, не больше 10 ----------
-- Сервер шлёт POST на endpoint из этой таблицы. Без проверки любой мог вписать
-- свой адрес (сервер стучался бы куда угодно) или тысячи строк (рассылка вставала).
create or replace function public.is_push_endpoint(url text)
returns boolean
language sql
immutable
as $$
  select url ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)/'
     and char_length(url) <= 1000;
$$;
delete from public.push_subscriptions where not public.is_push_endpoint(endpoint);
alter table public.push_subscriptions drop constraint if exists push_subscriptions_endpoint_valid;
alter table public.push_subscriptions add constraint push_subscriptions_endpoint_valid
  check (public.is_push_endpoint(endpoint));
alter table public.push_subscriptions drop constraint if exists push_subscriptions_keys_size;
alter table public.push_subscriptions add constraint push_subscriptions_keys_size
  check (char_length(p256dh) <= 200 and char_length(auth) <= 100 and char_length(time_zone) <= 64) not valid;

create or replace function public.limit_push_subscriptions()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('push:' || new.user_id::text));
  if (select count(*) from public.push_subscriptions s where s.user_id = new.user_id) >= 10 then
    raise exception 'too_many_push_subscriptions';
  end if;
  return new;
end;
$$;
drop trigger if exists push_subscriptions_limit on public.push_subscriptions;
create trigger push_subscriptions_limit
  before insert on public.push_subscriptions
  for each row execute function public.limit_push_subscriptions();

-- ---------- Друзья: попытки по коду, смена кода ----------
-- Каждая попытка добавить по коду записывается. Больше 20 в час — пауза:
-- так коды не перебрать. Неверный код не бросает ошибку, а возвращает
-- {"error": "code_not_found"}, чтобы запись о попытке не откатилась.
create table if not exists public.friend_code_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists friend_code_attempts_user_idx on public.friend_code_attempts (user_id, at);
alter table public.friend_code_attempts enable row level security;
revoke all on public.friend_code_attempts from anon, authenticated;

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
  -- Попытки одного человека — строго по очереди: иначе параллельные запросы
  -- одновременно видели «попыток меньше 20» и лимит перебора не работал.
  perform pg_advisory_xact_lock(hashtext('add_friend:' || me::text));
  delete from public.friend_code_attempts where user_id = me and at < now() - interval '1 day';
  if (select count(*) from public.friend_code_attempts where user_id = me and at > now() - interval '1 hour') >= 20 then
    raise exception 'too_many_attempts';
  end if;
  insert into public.friend_code_attempts (user_id) values (me);

  if length(clean) <> 6 then return json_build_object('error', 'code_not_found'); end if;
  select * into friend from public.profiles
    where friend_code = substr(clean, 1, 3) || '-' || substr(clean, 4, 3);
  if not found then return json_build_object('error', 'code_not_found'); end if;
  if friend.id = me then raise exception 'own_code'; end if;
  if (select count(*) from public.friendships where user_a = me or user_b = me) >= 100 then
    raise exception 'too_many_friends';
  end if;
  -- Лимит в 100 друзей — и у того, кого добавляют (если вы ещё не друзья).
  if not exists (select 1 from public.friendships
                 where user_a = least(me, friend.id) and user_b = greatest(me, friend.id))
     and (select count(*) from public.friendships where user_a = friend.id or user_b = friend.id) >= 100 then
    raise exception 'friend_has_too_many_friends';
  end if;
  insert into public.friendships (user_a, user_b)
    values (least(me, friend.id), greatest(me, friend.id))
    on conflict do nothing;

  -- Приглашение (этап 17): я новичок (аккаунту меньше 3 дней), меня ещё никто не приглашал,
  -- я сам не приглашал этого друга, и у него меньше 20 приглашённых.
  if (select u.created_at from auth.users u where u.id = me) > now() - interval '3 days'
     and not exists (select 1 from public.referrals r where r.invitee = friend.id and r.inviter = me)
     and (select count(*) from public.referrals r where r.inviter = friend.id) < 20 then
    insert into public.referrals (invitee, inviter) values (me, friend.id) on conflict do nothing;
  end if;

  return json_build_object('id', friend.id, 'name', friend.name, 'avatar', friend.avatar);
end;
$$;

-- Новый код друга: старый перестаёт работать (если ссылка ушла не тем людям,
-- или удалённый друг продолжает добавляться заново).
create or replace function public.reset_friend_code()
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  fresh text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.profiles set friend_code = public.gen_friend_code()
    where id = auth.uid()
    returning friend_code into fresh;
  return fresh;
end;
$$;

-- ---------- Удаление друга чистит всё общее ----------
-- Раньше оставались напарник по парному квесту (и его счётчик дел был виден),
-- открытые испытания и приглашения в отряд.
create or replace function public.remove_friend(friend uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  delete from public.friendships
    where user_a = least(me, friend) and user_b = greatest(me, friend);
  delete from public.duo_partners
    where (user_id = me and partner = friend) or (user_id = friend and partner = me);
  delete from public.challenges
    where status in ('pending', 'accepted')
      and ((from_user = me and to_user = friend) or (from_user = friend and to_user = me));
  delete from public.squad_invites
    where (user_id = me and invited_by = friend) or (user_id = friend and invited_by = me);
end;
$$;
-- То же для уже удалённых дружб.
delete from public.duo_partners d
  where not exists (
    select 1 from public.friendships f
    where f.user_a = least(d.user_id, d.partner) and f.user_b = greatest(d.user_id, d.partner)
  );

-- Парный квест: дела напарника видны, только пока вы друзья.
create or replace function public.duo_status(day date)
returns table (partner uuid, partner_name text, mutual boolean, mine int, theirs int, chosen_by uuid[])
language sql
security definer set search_path = public
stable
as $$
  with me as (select auth.uid() as id),
  mine as (
    select p.partner from public.duo_partners p, me
    where p.user_id = me.id
      and exists (
        select 1 from public.friendships f
        where f.user_a = least(me.id, p.partner) and f.user_b = greatest(me.id, p.partner)
      )
  )
  select
    m.partner,
    pr.name,
    exists (select 1 from public.duo_partners q, me where q.user_id = m.partner and q.partner = me.id),
    (select count(*)::int from public.completions c, me
      where c.user_id = me.id and c.day = duo_status.day and c.kind = 'done' and c.item_id is not null),
    -- Дела напарника видны, только когда он тоже выбрал тебя, и только за
    -- вчера/сегодня/завтра: иначе можно было смотреть чужую историю по дням.
    (select count(*)::int from public.completions c, me
      where m.partner is not null and c.user_id = m.partner and c.day = duo_status.day
        and c.kind = 'done' and c.item_id is not null
        and duo_status.day between current_date - 1 and current_date + 1
        and exists (select 1 from public.duo_partners q where q.user_id = m.partner and q.partner = me.id)),
    array(select q.user_id from public.duo_partners q, me where q.partner = me.id)
  from (select (select partner from mine) as partner) m
  left join public.profiles pr on pr.id = m.partner;
$$;

-- ---------- Испытание: только своя новая невыполненная задача ----------
-- Раньше можно было привязать к испытанию старую уже выполненную задачу
-- и сразу забрать бонус обоим, ничего не делая.
create or replace function public.answer_challenge(challenge uuid, accept boolean, item uuid default null)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  ch public.challenges%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into ch from public.challenges c
    where c.id = challenge and c.to_user = me and c.status = 'pending'
    for update;
  if not found then raise exception 'challenge_not_found'; end if;
  if accept then
    if item is null
       or not exists (
         select 1 from public.items i
         where i.id = item and i.user_id = me and i.repeat_days is null
           and i.created_at >= ch.created_at - interval '1 minute'
       )
       or exists (select 1 from public.completions x where x.item_id = item)
       or exists (select 1 from public.challenges o where o.item_id = item and o.id <> ch.id) then
      raise exception 'bad_item';
    end if;
  end if;
  update public.challenges c
    set status = case when accept then 'accepted' else 'declined' end,
        item_id = case when accept then item else null end,
        updated_at = now()
    where c.id = challenge;
end;
$$;

-- ---------- Заметка может быть только с заголовком ----------
alter table public.notes drop constraint if exists notes_content_check;
alter table public.notes drop constraint if exists notes_content_length;
alter table public.notes add constraint notes_content_length check (char_length(content) <= 20000);

-- ---------- Сброс прогресса чистит и социальные игры ----------
-- Друзья и отряд остаются (это не прогресс), а испытания, напарник, участие
-- в лигах и полученные огоньки уходят вместе с историей выполнений.
create or replace function public.reset_my_data()
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  delete from public.challenges      where from_user = me or to_user = me;
  delete from public.duels           where user_a = me or user_b = me;
  delete from public.duo_partners    where user_id = me;
  delete from public.league_members  where user_id = me;
  delete from public.cheers          where to_user = me;
  delete from public.achievements    where user_id = me;
  delete from public.notes           where user_id = me;
  delete from public.calendar_events where user_id = me;
  delete from public.chat_messages   where user_id = me;
  delete from public.moods           where user_id = me;
  delete from public.completions     where user_id = me;
  delete from public.items           where user_id = me;
  delete from public.folders         where user_id = me;
  update public.profiles
    set total_xp = 0, avatar = null, background = null
    where id = me;
end;
$$;

revoke all on function public.add_friend(text) from public, anon;
revoke all on function public.reset_friend_code() from public, anon;
revoke all on function public.remove_friend(uuid) from public, anon;
revoke all on function public.duo_status(date) from public, anon;
revoke all on function public.answer_challenge(uuid, boolean, uuid) from public, anon;
revoke all on function public.reset_my_data() from public, anon;
revoke all on function public.limit_push_subscriptions() from public, anon, authenticated;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.reset_friend_code() to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.duo_status(date) to authenticated;
grant execute on function public.answer_challenge(uuid, boolean, uuid) to authenticated;
grant execute on function public.reset_my_data() to authenticated;

-- ============================================================
--  ЭТАП 20: ИСПРАВЛЕНИЯ ПО АУДИТУ ANTIGRAVITY (2026-12)
--  Остальные правки этапа — прямо в функциях выше (add_friend, gen_friend_code,
--  join_league, check_completion, reset_my_data, profiles_avatar_safe).
--  Повторный запуск безопасен.
-- ============================================================

-- Фиксированный search_path у оставшихся функций: без него функция ищет таблицы
-- и операторы по пути того, кто её вызвал (предупреждение линтера Supabase).
alter function public.chat_set_created_at() set search_path = public;
alter function public.league_move(integer, integer, integer, integer) set search_path = public;
alter function public.is_push_endpoint(text) set search_path = public;

-- Старый триггер опыта по задачам давно снят (опыт считает журнал completions),
-- а функция с правами владельца осталась. Убираем.
drop function if exists public.apply_item_xp();

-- ============================================================
--  ЭТАП 21: ПОВТОРНЫЙ АУДИТ ANTIGRAVITY (2026-12, v2)
--  Правки функций — прямо в них выше (delete_my_account, leave_squad,
--  join_league, duo_status). Здесь — индексы, лимит файлов и возврат
--  попытки чата. Повторный запуск безопасен.
-- ============================================================

-- Индексы под частые поиски: испытание по задаче (проверяется при каждом
-- выполнении) и отряды капитана (удаление аккаунта, каскад).
create index if not exists challenges_item_idx on public.challenges (item_id) where item_id is not null;
create index if not exists squads_owner_idx on public.squads (owner);

-- Не больше 20 файлов в своей папке Storage. Приложение удаляет старую
-- картинку при замене, так что столько нужно разве что при сбоях. Без лимита
-- один человек мог залить в публичный бакет хоть всю квоту проекта.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    drop policy if exists "avatars_insert_own" on storage.objects;
    create policy "avatars_insert_own" on storage.objects for insert to authenticated
      with check (
        bucket_id = 'avatars'
        and (storage.foldername(name))[1] = auth.uid()::text
        and lower(storage.extension(name)) in ('jpg', 'png', 'webp', 'gif')
        and (
          select count(*) from storage.objects o
          where o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = auth.uid()::text
        ) < 20
      );
  end if;
exception when others then
  raise notice 'Storage не настроен: %', sqlerrm;
end
$$;

-- Gemini не ответил (перегрузка, таймаут) — попытку чата возвращаем.
-- Вызывает только сервер сервисным ключом: сам пользователь вернуть себе
-- лимит не может (у authenticated права нет).
create or replace function public.refund_ai_quota(uid uuid)
returns void
language sql
security definer set search_path = public
as $$
  update public.ai_usage set used = greatest(0, used - 1)
  where user_id = uid and day = current_date;
$$;
revoke all on function public.refund_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.refund_ai_quota(uuid) to service_role;

-- ============================================================
--  ЭТАП 22: ТРИГГЕРНЫЕ ФУНКЦИИ НЕ ТОРЧАТ НАРУЖУ (2026-12)
--  Это функции триггеров, их вызывает сама база. Через /rest/v1/rpc их
--  всё равно не запустить, но лишний доступ убираем: советник Supabase
--  (Security Advisor) на них ругался. Триггеры работают как раньше,
--  право EXECUTE проверяется только при создании триггера.
-- ============================================================
revoke all on function public.apply_completion_xp() from public, anon, authenticated;
revoke all on function public.check_completion() from public, anon, authenticated;
revoke all on function public.check_item_folder_owner() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
