// ============================================================
//  Серверная функция Vercel: POST /api/push-cron
//  Раз в 15 минут её вызывает планировщик базы (pg_cron в Supabase, см. supabase/push.sql).
//  Смотрит, у кого сейчас 9 утра или 7 вечера по его часовому поясу, и шлёт
//  напоминание пушем — оно приходит, даже когда сайт закрыт.
//  Ключи только здесь: SUPABASE_SERVICE_ROLE_KEY (читает данные всех, в браузер не попадает),
//  VAPID_PRIVATE_KEY (подпись пушей), CRON_SECRET (чтобы функцию не дёргал кто попало).
// ============================================================
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { timingSafeEqual } from 'node:crypto';
import { buildReminder, reminderKindAt } from '../src/lib/reminders.js';
import { isPushEndpoint } from '../src/lib/pushEndpoint.js';

// Сравнение секрета за постоянное время: по скорости ответа его не подобрать.
export function secretMatches(header, secret) {
  const a = Buffer.from(String(header || ''));
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Supabase отдаёт не больше 1000 строк за запрос: читаем страницами.
const PAGE = 1000;
export async function fetchPaged(makeQuery) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await makeQuery().range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}

// Отправка пачками: по одному в цикле рассылка на тысячи подписок упиралась в таймаут.
const BATCH = 20;
// Сколько id людей в одном запросе .in(...): фильтр едет в адресе GET-запроса,
// и при сотнях людей в одном часовом поясе адрес не влезал в лимит (HTTP 414).
// 60 uuid — около 2,3 КБ адреса.
export const USER_CHUNK = 60;
export const chunk = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

// Дата и час «у человека», по его часовому поясу из подписки.
export function localNow(timeZone, now = new Date()) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return localNow('UTC', now); // неизвестный пояс — считаем по UTC
  }
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

const rowToItem = (r) => ({
  id: r.id, title: r.title, icon: r.icon, completed: r.completed,
  repeatDays: r.repeat_days ?? null, dueDate: r.due_date ?? null,
});
const rowToCompletion = (r) => ({ itemId: r.item_id, kind: r.kind ?? 'done', day: r.day });

export default async function handler(req, res) {
  // Планировщик (pg_net) шлёт POST; GET оставлен для ручной проверки и Vercel Cron.
  if (req.method && !['POST', 'GET'].includes(req.method)) return res.status(405).json({ error: 'method_not_allowed' });
  // trim: при вставке секрета в Vercel легко прихватить пробел или перенос строки.
  const secret = (process.env.CRON_SECRET || '').trim().replace(/^['"]|['"]$/g, '');
  if (!secret || !secretMatches(req.headers.authorization, secret)) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  // trim и снятие кавычек: при вставке в Vercel легко прихватить пробел, перенос строки или кавычки.
  const env = (name) => (process.env[name] || '').trim().replace(/^['"]|['"]$/g, '');
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const publicKey = env('VAPID_PUBLIC_KEY') || env('VITE_VAPID_PUBLIC_KEY');
  const privateKey = env('VAPID_PRIVATE_KEY');
  const missing = Object.entries({ SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: serviceKey, VITE_VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey })
    .filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return res.status(503).json({ error: 'not_configured', missing });

  // Ответ видит только планировщик (он знает CRON_SECRET), поэтому пишем, на каком шаге сломалось.
  // Сами ключи в ответ не попадают — только текст ошибки.
  let stage = 'vapid';
  try {
    webpush.setVapidDetails(env('VAPID_SUBJECT') || 'https://winfinity-w1ns.vercel.app', publicKey, privateKey);
    stage = 'database';
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const now = new Date();
    const result = await sendDueReminders(db, now, (sub, payload) => {
      // Чужой адрес (не сервис пушей) не трогаем и удаляем как мёртвую подписку.
      if (!isPushEndpoint(sub.endpoint)) return Promise.reject(Object.assign(new Error('bad endpoint'), { statusCode: 410 }));
      return webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 3600 });
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error('push-cron failed', stage, err);
    const detail = String(err?.message || err?.code || err).slice(0, 200);
    return res.status(500).json({ error: 'server_error', stage, detail });
  }
}

// Вся логика рассылки отдельно от HTTP: так её можно проверить тестом без сети.
export async function sendDueReminders(db, now, send) {
  const subs = await fetchPaged(() => db.from('push_subscriptions').select('*').order('endpoint'));

  // Кому и какое напоминание пора (каждого вида — одно в день).
  const due = [];
  for (const s of subs || []) {
    const { day, hour } = localNow(s.time_zone, now);
    const kind = reminderKindAt(hour, day, { morning: s.last_morning, evening: s.last_evening });
    if (kind) due.push({ sub: s, kind, day });
  }
  if (!due.length) return { checked: subs?.length || 0, sent: 0 };

  // Дела и журнал нужных людей одним запросом на всех.
  const userIds = [...new Set(due.map((d) => d.sub.user_id))];
  // 9 дней: хватает, чтобы понять, потрачена ли заморозка этой недели.
  const minDay = new Date(now.getTime() - 9 * 86400000).toISOString().slice(0, 10);
  const items = [];
  const comps = [];
  for (const ids of chunk(userIds, USER_CHUNK)) {
    const [i, c] = await Promise.all([
      fetchPaged(() => db.from('items').select('id, user_id, title, icon, completed, repeat_days, due_date').in('user_id', ids).order('id')),
      fetchPaged(() => db.from('completions').select('user_id, item_id, kind, day').in('user_id', ids).gte('day', minDay).order('id')),
    ]);
    items.push(...i);
    comps.push(...c);
  }
  const byUser = (rows, map) => {
    const m = new Map();
    for (const r of rows || []) {
      if (!m.has(r.user_id)) m.set(r.user_id, []);
      m.get(r.user_id).push(map(r));
    }
    return m;
  };
  const itemsOf = byUser(items, rowToItem);
  const compsOf = byUser(comps, rowToCompletion);

  let sent = 0;
  let removed = 0;
  const deliver = async ({ sub, kind, day }) => {
    // Отмечаем сразу: даже если говорить нечего, позже в этот день этот вид не шлём.
    // Отметка с условием «ещё не отмечено сегодня»: если два запуска планировщика
    // наложились, второй не обновит ни строки и второй раз не пришлёт.
    const { data: marked, error: markError } = await db.from('push_subscriptions')
      .update({ [`last_${kind}`]: day })
      .eq('endpoint', sub.endpoint)
      .or(`last_${kind}.is.null,last_${kind}.neq.${day}`)
      .select('endpoint');
    if (markError) { console.error('push mark failed', markError.message); return; }
    if (!marked?.length) return;
    const msg = buildReminder(kind, itemsOf.get(sub.user_id) || [], compsOf.get(sub.user_id) || [], day);
    if (!msg) return;
    try {
      await send(sub, JSON.stringify({ ...msg, tag: `winfinity-${kind}`, url: '/' }));
      sent += 1;
    } catch (err) {
      // 404/410 — подписка умерла (удалили приложение, сбросили разрешение): убираем.
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        removed += 1;
      } else {
        console.error('push send failed', err?.statusCode, err?.body || err?.message);
      }
    }
  };
  for (let i = 0; i < due.length; i += BATCH) {
    await Promise.all(due.slice(i, i + BATCH).map(deliver));
  }
  return { checked: subs.length, due: due.length, sent, removed };
}
