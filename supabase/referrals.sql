-- ============================================================
--  ЭТАП 17: НАГРАДА ЗА ПРИГЛАШЁННОГО ДРУГА
--  Новичок добавил друга по коду в первые 3 дня после регистрации — значит, его пригласили.
--  Когда новичок сделает первые 3 дела, пригласивший получает 100 XP, новичок 50 XP.
--  Пригласить с наградой можно до 20 человек (от фермы фейков).
--  Нужен уже выполненный squads.sql. Выполни файл целиком в SQL Editor, повторно — можно.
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

-- Проверка выполнений: всё как в squads.sql, плюс награда за приглашение (quest_id 'invite:<id новичка>').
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
