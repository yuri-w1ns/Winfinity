import { STATS } from '../../data/stats';
import { IconHealth, IconStrength, IconMind, IconSuccess } from '../Icons';

// Общие данные кусочков интерфейса на лендинге.
export const STAT_ICON = { health: IconHealth, strength: IconStrength, mind: IconMind, success: IconSuccess };
export const STAT = Object.fromEntries(STATS.map((s) => [s.id, s]));

// Демо-задачи окна: по ходу шагов отмечаются по одной.
export const DEMO_TASKS = [
  { emoji: '💧', title: 'Выпить 2 литра воды', xp: 20, stat: 'health' },
  { emoji: '🏋️', title: 'Тренировка в зале', xp: 40, stat: 'strength' },
  { emoji: '📚', title: 'Почитать 20 минут', xp: 20, stat: 'mind' },
  { emoji: '🎧', title: 'Доделать бит', xp: 40, stat: 'success' },
];
const BASE = { health: 34, strength: 22, mind: 41, success: 18 };

export function demoState(step) {
  const done = Math.min(DEMO_TASKS.length, step);
  const values = { ...BASE };
  let xp = 30;
  DEMO_TASKS.slice(0, done).forEach((t) => { values[t.stat] += Math.round(t.xp / 2); xp += t.xp; });
  return { done, values, level: xp >= 100 ? 2 : 1, progress: (xp % 100) / 100, last: done ? DEMO_TASKS[done - 1] : null };
}

