-- ============================================================
--  ЭТАП 17: БЫСТРЫЕ ФРАЗЫ ДРУГУ
--  Вместо одного огонька можно выбрать фразу. По-прежнему одна в день каждому другу.
--  Нужен уже выполненный cheers.sql. Выполни файл целиком, повторно — можно.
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
