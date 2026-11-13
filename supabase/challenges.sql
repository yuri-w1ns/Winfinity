-- ============================================================
--  ЭТАП 15.4: ИСПЫТАНИЕ ДРУГУ
--  Шлёшь другу задачу: «30 отжиманий сегодня». Друг принимает — у него появляется задача.
--  Выполнил — оба получают бонус +10 XP (у друга ещё и опыт за саму задачу).
--  Нужен уже выполненный friends.sql. Выполни файл целиком в SQL Editor, повторно — можно.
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
