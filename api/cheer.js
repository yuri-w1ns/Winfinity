// ============================================================
//  Серверная функция Vercel: POST /api/cheer  { friendId }
//  Сам огонёк приложение уже записало в базу (send_cheer). Здесь только пуш другу.
//  Пуш уходит один раз на огонёк: флаг pushed ставим атомарно, повторный вызов ничего не шлёт.
// ============================================================
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { phraseText } from '../src/lib/phrases.js';
import { isPushEndpoint } from '../src/lib/pushEndpoint.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const env = (name) => (process.env[name] || '').trim().replace(/^['"]|['"]$/g, '');
const safeJson = (s) => { try { return JSON.parse(s); } catch { return {}; } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const anonKey = env('SUPABASE_ANON_KEY') || env('VITE_SUPABASE_ANON_KEY');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const publicKey = env('VAPID_PUBLIC_KEY') || env('VITE_VAPID_PUBLIC_KEY');
  const privateKey = env('VAPID_PRIVATE_KEY');
  if (!url || !anonKey || !serviceKey || !publicKey || !privateKey) return res.status(503).json({ error: 'not_configured' });

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  const auth = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await auth.auth.getUser(token);
  const me = userData?.user;
  if (userError || !me) return res.status(401).json({ error: 'unauthorized' });

  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const friendId = String(body.friendId || '');
  if (!UUID.test(friendId)) return res.status(400).json({ error: 'bad_friend' });

  try {
    webpush.setVapidDetails(env('VAPID_SUBJECT') || 'https://winfinity-w1ns.vercel.app', publicKey, privateKey);
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const result = await pushCheer(db, me.id, friendId, (sub, payload) => {
      if (!isPushEndpoint(sub.endpoint)) return Promise.reject(Object.assign(new Error('bad endpoint'), { statusCode: 410 }));
      return webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 6 * 3600 });
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error('cheer push failed', err);
    return res.status(500).json({ error: 'server_error' });
  }
}

// Логика отдельно от HTTP — проверяется тестом без сети.
export async function pushCheer(db, fromId, toId, send) {
  // Берём свежий огонёк, по которому пуш ещё не слали, и сразу помечаем его.
  const since = new Date(Date.now() - 10 * 60000).toISOString();
  const { data: taken, error } = await db.from('cheers')
    .update({ pushed: true })
    .eq('from_user', fromId).eq('to_user', toId).eq('pushed', false).gte('created_at', since)
    .select('emoji');
  if (error) throw error;
  if (!taken?.length) return { sent: 0 };

  const [{ data: profile }, { data: subs, error: subsError }] = await Promise.all([
    db.from('profiles').select('name').eq('id', fromId).maybeSingle(),
    db.from('push_subscriptions').select('*').eq('user_id', toId).limit(10),
  ]);
  if (subsError) throw subsError;
  const name = profile?.name || 'Друг';
  const payload = JSON.stringify({
    title: `${taken[0].emoji} ${name}`,
    body: phraseText(taken[0].emoji),
    tag: `winfinity-cheer-${fromId}`,
    url: '/friends',
  });

  let sent = 0;
  for (const sub of subs || []) {
    try {
      await send(sub, payload);
      sent += 1;
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      } else {
        console.error('cheer send failed', err?.statusCode, err?.body || err?.message);
      }
    }
  }
  return { sent };
}
