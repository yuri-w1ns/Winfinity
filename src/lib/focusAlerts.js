// Сигнал об окончании фазы помодоро: короткий звук и системное уведомление,
// если вкладка в фоне. Всё необязательное: без поддержки браузера просто молчим.

import { playSound } from './sounds';

export const playChime = () => playSound('chime');

// Разрешение на уведомления спрашиваем по нажатию «Старт» (браузеры требуют жест).
export function askNotificationPermission() {
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
}

export function notify(title, body) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if (!document.hidden) return;
  try {
    // silent: системный звук не нужен, наш уже прозвучал (playChime).
    new Notification(title, { body, icon: '/icon/logo-wins.png', tag: 'winfinity-pomodoro', silent: true });
  } catch {
    // на некоторых мобильных браузерах конструктор запрещён
  }
}

export const formatTimer = (ms) => {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
