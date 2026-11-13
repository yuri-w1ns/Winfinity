import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FOCUS_MIN_MINUTES, FOCUS_MAX_MINUTES, clamp } from '../lib/gameRules';

// ============================================================
//  Таймер помодоро.
//
//  Храним не «сколько секунд осталось», а момент окончания (endsAt).
//  Оставшееся время = endsAt - сейчас. Поэтому таймер не сбивается,
//  если вкладка уснула, браузер притормозил интервал или страницу
//  перезагрузили: состояние лежит в localStorage (persist).
//
//  phase: 'work' — фокус, 'break' — перерыв.
//  status: 'idle' — не запущен, 'running' — идёт, 'paused' — на паузе.
// ============================================================

export const WORK_PRESETS = [15, 25, 50, 90];
export const BREAK_PRESETS = [5, 10, 20];
// Глубокая работа: 2–3 минуты собираешь внимание на одном предмете, 90 минут без отвлечений,
// потом 20 минут настоящего отдыха — без телефона и ноутбука.
export const DEEP_WORK = { work: 90, break: 20 };
const MINUTE = 60 * 1000;

const initial = {
  phase: 'work',
  status: 'idle',
  endsAt: null,       // мс, когда закончится текущая фаза (если running)
  remainingMs: null,  // сколько оставалось в момент паузы (если paused)
  startedAt: null,    // мс, когда нажали «Старт»/«Продолжить» (раньше этого экран не считает)
  workMinutes: 25,
  breakMinutes: 5,
  itemId: null,       // задача, над которой идёт фокус (необязательно)
};

const phaseMs = (s, phase = s.phase) => (phase === 'work' ? s.workMinutes : s.breakMinutes) * MINUTE;

export const usePomodoroStore = create(
  persist(
    (set, get) => ({
      ...initial,

      // Сколько миллисекунд осталось в текущей фазе.
      remaining: (now = Date.now()) => {
        const s = get();
        if (s.status === 'running') return Math.max(0, s.endsAt - now);
        if (s.status === 'paused') return s.remainingMs;
        return phaseMs(s);
      },

      start: (now = Date.now()) => {
        const s = get();
        if (s.status === 'running') return;
        const left = s.status === 'paused' ? s.remainingMs : phaseMs(s);
        set({ status: 'running', endsAt: now + left, remainingMs: null, startedAt: now });
      },

      pause: (now = Date.now()) => {
        const s = get();
        if (s.status !== 'running') return;
        set({ status: 'paused', remainingMs: Math.max(0, s.endsAt - now), endsAt: null });
      },

      // Сброс текущей фазы без награды.
      reset: () => set({ status: 'idle', endsAt: null, remainingMs: null }),

      // Пропустить перерыв (или бросить фокус без награды) и перейти к другой фазе.
      skip: () => set({ phase: get().phase === 'work' ? 'break' : 'work', status: 'idle', endsAt: null, remainingMs: null }),

      // Фаза закончилась: после фокуса сразу стартует перерыв, после перерыва — ждём старта.
      finishPhase: (endedAt) => {
        const s = get();
        if (s.phase === 'work') {
          set({ phase: 'break', status: 'running', endsAt: endedAt + phaseMs(s, 'break'), remainingMs: null, startedAt: endedAt });
        } else {
          set({ phase: 'work', status: 'idle', endsAt: null, remainingMs: null });
        }
      },

      // Длительности меняются только когда таймер не идёт.
      setWorkMinutes: (m) => {
        if (get().status !== 'idle') return;
        set({ workMinutes: clamp(Math.round(m), FOCUS_MIN_MINUTES, FOCUS_MAX_MINUTES) });
      },
      setBreakMinutes: (m) => {
        if (get().status !== 'idle') return;
        set({ breakMinutes: clamp(Math.round(m), 1, 30) });
      },
      setItemId: (itemId) => set({ itemId }),
    }),
    {
      name: 'winfinity_pomodoro',
      // Сохраняем только данные, не функции.
      partialize: ({ phase, status, endsAt, remainingMs, startedAt, workMinutes, breakMinutes, itemId }) =>
        ({ phase, status, endsAt, remainingMs, startedAt, workMinutes, breakMinutes, itemId }),
    },
  ),
);
