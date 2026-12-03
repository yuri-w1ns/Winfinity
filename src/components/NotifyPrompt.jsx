import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import Mascot, { MASCOT_NAME } from './onboarding/Mascot';
import { readJSON, writeJSON } from '../lib/localStore';
import { remindersEnabled, enableReminders } from '../hooks/useReminders';
import { MORNING_HOUR, EVENING_HOUR } from '../lib/reminders';
import { showToast } from '../lib/toast';

const PROMPT_KEY = 'winfinity_notify_prompt'; // { dismissedAt }
const ASK_AGAIN_MS = 3 * 24 * 60 * 60 * 1000;

// Гир сам спрашивает про уведомления и объясняет зачем — а не браузер «из ниоткуда».
export default function NotifyPrompt() {
  const ready = useAppStore((s) => !s.loading && Boolean(s.user) && s.onboarded === true);
  const hasTasks = useAppStore((s) => s.tasks.length + s.goals.length > 0);
  const [open, setOpen] = useState(false);
  // Только на главной: в календаре и аналитике карточка закрывала формы и кнопки.
  const onHome = useLocation().pathname === '/';

  useEffect(() => {
    if (!ready || !hasTasks || remindersEnabled()) return undefined;
    const { dismissedAt } = readJSON(PROMPT_KEY, {});
    if (dismissedAt && Date.now() - dismissedAt < ASK_AGAIN_MS) return undefined;
    // Не в первую секунду: сначала человек видит свои дела, отчёт и настроение.
    const t = setTimeout(() => {
      if (!document.querySelector('[role="dialog"]')) setOpen(true);
    }, 20_000);
    return () => clearTimeout(t);
  }, [ready, hasTasks]);

  if (!open || !onHome) return null;

  const later = () => {
    writeJSON(PROMPT_KEY, { dismissedAt: Date.now() });
    setOpen(false);
  };
  const allow = async () => {
    setOpen(false);
    await enableReminders();
    // Отказал в разрешении — пуши не придут, напомним только при открытой вкладке.
    const granted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
    showToast({
      message: granted
        ? `Договорились! Напомню в ${MORNING_HOUR}:00 и ${EVENING_HOUR}:00`
        : `Уведомления запрещены в браузере, поэтому напомню в ${MORNING_HOUR}:00 и ${EVENING_HOUR}:00, только если вкладка открыта`,
      duration: granted ? undefined : 8000,
    });
  };

  return (
    <div className="fixed z-[9998] left-4 right-4 bottom-24 md:left-auto md:right-6 md:bottom-28 md:w-[360px] animate-popover-in">
      <div className="flex gap-3 p-4 rounded-3xl bg-white/95 border border-white shadow-[0_20px_50px_rgba(0,0,0,0.2)]">
        <Mascot mood="hi" className="w-14 h-14 flex-shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-800">{MASCOT_NAME}: можно я буду напоминать?</p>
          <p className="mt-1 text-xs text-gray-600 leading-relaxed">
            Утром скажу, что у тебя на сегодня, а вечером — если что-то осталось. Максимум два раза в день, без спама.
            Браузер спросит разрешение — нажми «Разрешить».
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={allow} className="px-3.5 py-2 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors">
              Включить
            </button>
            <button type="button" onClick={later} className="px-3.5 py-2 rounded-xl text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors">
              Не сейчас
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
