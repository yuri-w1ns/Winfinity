-- ============================================================
--  ЭТАП 18: ОТРЯДЫ
--  Отряд — до 5 друзей. Цель на неделю: вместе набрать 250 XP на каждого участника.
--  Дошли до цели — каждый забирает +50 XP. Звать в отряд можно только друзей.
--  Нужны уже выполненные friends.sql, challenges.sql и duo.sql. Выполни файл целиком, повторно — можно.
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
  delete from public.squad_members where user_id = me returning squad_id into sid;
  if sid is null then return; end if;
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

-- Проверка выполнений: всё как в duo.sql, плюс бонус отряда (quest_id 'squad:<понедельник>').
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