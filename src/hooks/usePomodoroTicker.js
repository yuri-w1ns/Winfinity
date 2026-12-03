import { useEffect } from 'react';
import { usePomodoroStore } from '../store/usePomodoroStore';
import { useAppStore, ITEM_TYPES } from '../store/useAppStore';
import { completionForFocus, focusMinutesOn } from '../lib/completions';
import { localDay, focusXP, FOCUS_MIN_MINUTES, FOCUS_DAILY_CAP_MINUTES } from '../lib/gameRules';
import { playChime, notify, formatTimer } from '../lib/focusAlerts';
import { getBaseTitle } from '../lib/pageTitle';

// Сессия, закончившаяся больше 12 часов назад (вкладку закрыли и забыли),
// опыт уже не даёт: база всё равно примет только вчера/сегодня.
const STALE_AFTER_MS = 12 * 60 * 60 * 1000;
// Последняя записанная сессия: защита от двойной записи, если открыто две вкладки.
const LAST_RECORDED_KEY = 'winfinity_pomodoro_last_recorded';

// Записать завершённую фокус-сессию в журнал (она и даёт опыт).
// Возвращает начисленный XP или 0, если сессия не засчитана.
export function recordFocusSession({ minutes, itemId, endedAt }) {
  if (Date.now() - endedAt > STALE_AFTER_MS) return 0;
  try {
    if (localStorage.getItem(LAST_RECORDED_KEY) === String(endedAt)) return 0;
    localStorage.setItem(LAST_RECORDED_KEY, String(endedAt));
  } catch {
    // без localStorage просто пишем
  }

  const app = useAppStore.getState();
  // Дневной лимит фокуса: остаток добираем частично, меньше 5 минут не пишем.
  const used = focusMinutesOn(app.completions, localDay(endedAt));
  const counted = Math.min(minutes, FOCUS_DAILY_CAP_MINUTES - used);
  if (counted < FOCUS_MIN_MINUTES) return 0;

  const item = itemId
    ? Object.keys(ITEM_TYPES).flatMap((k) => app[k]).find((i) => i.id === itemId) ?? null
    : null;
  app.addCompletion(completionForFocus({ minutes: counted, item, endedAt: new Date(endedAt) }));
  return focusXP(counted);
}

// Монтируется один раз в приложении: следит за таймером на любой странице,
// засчитывает фокус, переключает на перерыв и пишет время в заголовок вкладки.
export function usePomodoroTicker() {
  const ready = useAppStore((s) => Boolean(s.user) && !s.loading);
  const userId = useAppStore((s) => s.user?.id);

  // Таймер привязан к аккаунту: чужой (оставшийся в браузере) сбрасывается.
  // Этот эффект объявлен первым — он отрабатывает раньше, чем таймер засчитает фокус.
  useEffect(() => {
    if (userId) usePomodoroStore.getState().bindOwner(userId);
  }, [userId]);

  useEffect(() => {
    // Другая вкладка нажала «Старт»/«Пауза» — подтягиваем её состояние.
    const onStorage = (e) => {
      if (e.key === 'winfinity_pomodoro') usePomodoroStore.persist.rehydrate();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return undefined;

    const tick = () => {
      const s = usePomodoroStore.getState();
      if (s.status === 'running' && s.endsAt <= Date.now()) {
        const endedAt = s.endsAt;
        if (s.phase === 'work') {
          const xp = recordFocusSession({ minutes: s.workMinutes, itemId: s.itemId, endedAt });
          playChime();
          notify('Фокус завершён 🍅', xp ? `+${xp} XP. Время перерыва.` : 'Время перерыва.');
        } else {
          playChime();
          if (s.breakMinutes <= 2) notify('Разогрев окончен', 'Внимание собрано. Жми «Старт» и 90 минут без отвлечений.');
          else notify('Перерыв окончен', 'Готов к следующему подходу?');
        }
        s.finishPhase(endedAt);
      }

      const now = usePomodoroStore.getState();
      document.title = now.status === 'running'
        ? `${now.phase === 'work' ? '🍅' : '☕'} ${formatTimer(now.remaining())} · ${getBaseTitle()}`
        : getBaseTitle();
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      document.title = getBaseTitle();
    };
  }, [ready]);
}
