import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { buildReminder, dueReminderKind } from '../lib/reminders';
import { readJSON, writeJSON } from '../lib/localStore';
import { localDay } from '../lib/gameRules';
import { playSound } from '../lib/sounds';
import { showToast } from '../lib/toast';

export const REMINDERS_KEY = 'winfinity_reminders'; // { enabled, sent: { morning, evening } }

export const remindersEnabled = () => readJSON(REMINDERS_KEY, {}).enabled === true;
export const setRemindersEnabled = (enabled) =>
  writeJSON(REMINDERS_KEY, { ...readJSON(REMINDERS_KEY, {}), enabled });

// Включить напоминания: просим разрешение браузера (если он умеет) и включаем.
// Без разрешения напоминания всё равно приходят — тостом, пока сайт открыт.
export async function enableReminders() {
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch { /* старый Safari */ }
  }
  setRemindersEnabled(true);
  playSound('remind');
}


// Показать напоминание: вкладка в фоне — системное уведомление (тихое, звук наш),
// открыта — тост внутри приложения.
export function deliver({ title, body }) {
  playSound('remind');
  const canNotify = typeof Notification !== 'undefined' && Notification.permission === 'granted';
  if (canNotify && document.hidden) {
    try {
      const n = new Notification(title, { body, icon: '/icon/logo-wins.png', tag: 'winfinity-reminder', silent: true });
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
  useEffect(() => {
    const tick = () => {
      const state = readJSON(REMINDERS_KEY, {});
      if (state.enabled !== true) return;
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
