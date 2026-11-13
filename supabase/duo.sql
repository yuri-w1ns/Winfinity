-- ============================================================
--  ЭТАП 15.5: ПАРНЫЙ КВЕСТ ДНЯ
--  Выбираешь напарника из друзей. Когда вы выбрали друг друга, каждый день у вас общий квест:
--  каждый закрывает 3 дела. Сделали оба — по +30 XP. Не сделал один — бонуса нет ни у кого.
--  Нужны уже выполненные friends.sql и challenges.sql. Выполни файл целиком, повторно — можно.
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

-- Проверка журнала — та же, что в challenges.sql, плюс бонус парного квеста (quest_id = 'duo:<день>').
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
