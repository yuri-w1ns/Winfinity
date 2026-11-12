import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { buildReminder, dueReminderKind } from '../lib/reminders';
import { readJSON, writeJSON } from '../lib/localStore';
import { localDay } from '../lib/gameRules';
import { playSound } from '../lib/sounds';
import { showToast } from '../lib/toast';
import { pushActive, pushSupported, subscribePush } from '../lib/push';

export const REMINDERS_KEY = 'winfinity_reminders'; // { enabled, sent: { morning, evening } }

export const remindersEnabled = () => readJSON(REMINDERS_KEY, {}).enabled === true;
export const setRemindersEnabled = (enabled) =>
  writeJSON(REMINDERS_KEY, { ...readJSON(REMINDERS_KEY, {}), enabled });

// Включить напоминания: просим разрешение браузера (если он умеет) и включаем.
// Без разрешения напоминания всё равно приходят — тостом, пока сайт открыт.
// С аккаунтом и разрешением ещё и подписываемся на пуши: тогда напомним и при закрытом сайте.
export async function enableReminders() {
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch { /* старый Safari */ }
  }
  setRemindersEnabled(true);
  playSound('remind');
  const { user } = useAppStore.getState();
  if (user && !user.isDemo) await subscribePush(user.id);
}


// Показать напоминание: вкладка в фоне — системное уведомление (тихое, звук наш),
// открыта — тост внутри приложения.
export function deliver({ title, body }) {
  playSound('remind');
  const canNotify = typeof Notification !== 'undefined' && Notification.permission === 'granted';
  if (canNotify && document.hidden) {
    try {
      const n = new Notification(title, { body, icon: '/icon/app-192.png', tag: 'winfinity-reminder', silent: true });
      n.onclick = () => { window.focus(); n.close(); };
      return;
    } catch {
      // на некоторых мобильных браузерах конструктор запрещён — покажем тост
    }
  }
  showToast({ message: `${title}: ${body}`, duration: 8000 });
}

// Раз в минуту проверяем, не пора ли напомнить. Работает, пока сайт открыт
// (вкладка или установленное приложение) — без своего сервера иначе нельзя.
export function useReminders() {
  // Напоминания включили раньше (или в другом браузере выдали разрешение) —
  // тихо оформляем пуш-подписку и обновляем часовой пояс. Без лишних вопросов.
  const userId = useAppStore((s) => (s.user && !s.user.isDemo ? s.user.id : null));
  useEffect(() => {
    if (!userId || !remindersEnabled() || !pushSupported()) return;
    if (Notification.permission === 'granted') subscribePush(userId);
  }, [userId]);

  useEffect(() => {
    const tick = () => {
      const state = readJSON(REMINDERS_KEY, {});
      if (state.enabled !== true) return;
      // На этом устройстве напоминает сервер пушем — второй раз не надо.
      if (pushActive()) return;
      const { tasks, goals, completions, loading, user } = useAppStore.getState();
      if (loading || !user) return;
      const now = new Date();
      const sent = state.sent || {};
      const kind = dueReminderKind(now, sent);
      if (!kind) return;
      // Отмечаем как отправленное в любом случае: если дел нет, позже в этот день не дёргаем.
      writeJSON(REMINDERS_KEY, { ...state, sent: { ...sent, [kind]: localDay(now) } });
      const msg = buildReminder(kind, [...tasks, ...goals], completions);
      if (msg) deliver(msg);
    };
    const first = setTimeout(tick, 5000); // дать данным загрузиться
    const id = setInterval(tick, 60_000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
}
