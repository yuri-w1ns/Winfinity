import { supabase } from './supabaseClient';

// Пуш-уведомления: приходят, даже когда сайт закрыт. Браузер выдаёт «адрес»
// подписки, мы кладём его в базу (push_subscriptions), а сервер раз в 15 минут
// проверяет, кому пора напомнить (api/push-cron.js).
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY;
const FLAG = 'winfinity_push_on';

export const pushSupported = () =>
  Boolean(VAPID && supabase && typeof window !== 'undefined'
    && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined');

// Включены ли пуши на этом устройстве: тогда напоминания внутри сайта не дублируем.
export const pushActive = () => {
  try { return localStorage.getItem(FLAG) === '1'; } catch { return false; }
};
const setFlag = (on) => {
  try { if (on) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch { /* приватный режим */ }
};

// Ключ VAPID в base64url -> байты, как ждёт pushManager.subscribe.
export function urlBase64ToUint8Array(base64) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}

const timeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
};

const rowOf = (sub, userId) => {
  const json = sub.toJSON();
  return { endpoint: json.endpoint, user_id: userId, p256dh: json.keys.p256dh, auth: json.keys.auth, time_zone: timeZone() };
};

// Подписаться и сохранить подписку. Разрешение на уведомления должно быть уже выдано.
// Возвращает true, если пуши включены.
export async function subscribePush(userId) {
  if (!pushSupported() || !userId || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const options = { userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID) };
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe(options);
    let { error } = await supabase.from('push_subscriptions').upsert(rowOf(sub, userId), { onConflict: 'endpoint' });
    if (error) {
      // Подписка браузера осталась от другого аккаунта — берём новую.
      await sub.unsubscribe().catch(() => {});
      sub = await reg.pushManager.subscribe(options);
      ({ error } = await supabase.from('push_subscriptions').insert(rowOf(sub, userId)));
    }
    if (error) throw error;
    setFlag(true);
    return true;
  } catch (err) {
    console.warn('push subscribe failed', err);
    setFlag(false);
    return false;
  }
}

// Отписаться на этом устройстве (выключили напоминания или вышли из аккаунта).
export async function unsubscribePush() {
  setFlag(false);
  if (!pushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } catch (err) {
    console.warn('push unsubscribe failed', err);
  }
}
