-- ============================================================
--  Планировщик пуш-напоминаний Winfinity. Выполнить один раз вручную
--  в Supabase → SQL Editor (в schema.sql его нет: секрет у каждого свой).
--  Таблица подписок push_subscriptions создаётся в schema.sql (этап 14).
--
--  Сначала включи расширения pg_cron и pg_net:
--  Database → Extensions → найди pg_cron → Enable, затем pg_net → Enable.
--  Замени ТВОЙ_CRON_SECRET на то же значение, что в переменной CRON_SECRET в Vercel.
--  Секрет попадёт в таблицу cron.job: её видит только владелец базы, клиентам
--  (anon, authenticated) она недоступна.
-- ============================================================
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
