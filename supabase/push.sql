-- ============================================================
--  Пуш-напоминания Winfinity. Выполнить один раз в Supabase → SQL Editor.
--  Шаг 1 — таблица подписок. Шаг 2 — планировщик раз в 15 минут.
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

-- Шаг 2. Планировщик. Сначала включи расширения pg_cron и pg_net:
-- Database → Extensions → найди pg_cron → Enable, затем pg_net → Enable.
-- Замени ТВОЙ_CRON_SECRET на то же значение, что в переменной CRON_SECRET в Vercel.
select cron.unschedule('winfinity-push') where exists (select 1 from cron.job where jobname = 'winfinity-push');
select cron.schedule(
  'winfinity-push',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://winfinity-w1ns.vercel.app/api/push-cron',
    headers := jsonb_build_object('Authorization', 'Bearer ТВОЙ_CRON_SECRET', 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
  $$
);
