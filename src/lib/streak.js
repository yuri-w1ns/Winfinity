import { localDay, addDays, parseDay } from './gameRules.js';

// Серия дней с заморозкой.
// Активный день — хоть одно выполнение или фокус (не штраф).
// Заморозка: один пропущенный день в календарную неделю (пн–вс) не рвёт серию,
// но и не добавляет к ней день. Срабатывает сама и только на одиночный пропуск:
// два пропуска подряд обрывают серию всегда.
// Всё считается из журнала выполнений, поэтому база не нужна, а накрутить нечего.

// Награды за серию: рамка-пламя у аватарки. Открывается по лучшей серии,
// поэтому однажды заработанная рамка не пропадает.
export const STREAK_TIERS = [
  { days: 7, id: 'bronze', name: 'Бронзовое пламя', colors: ['#f2a65a', '#b45309'] },
  { days: 30, id: 'silver', name: 'Серебряное пламя', colors: ['#cbd5e1', '#64748b'] },
  { days: 100, id: 'gold', name: 'Золотое пламя', colors: ['#fde68a', '#f59e0b'] },
];

// Понедельник недели, в которую попал день.
export function weekStart(day) {
  return addDays(day, -((parseDay(day).getDay() + 6) % 7));
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_DAY = '2020-01-01';

export function streakInfo(activeDays, today = localDay()) {
  // Только настоящие даты не старше 2020 года: битая дата в localStorage гостя
  // («0001-01-01») заставляла цикл ниже пройти сотни тысяч дней и вешала вкладку.
  const days = new Set([...(activeDays || [])].filter((d) => typeof d === 'string' && DAY_RE.test(d) && d >= MIN_DAY));
  const empty = { current: 0, best: 0, frozen: [], freezeAvailable: true, activeToday: false };
  if (days.size === 0) return empty;

  let first = today;
  for (const d of days) if (d < first) first = d;

  const usedWeeks = new Set();
  const frozen = [];
  let run = 0;
  let best = 0;
  for (let d = first; d <= today; d = addDays(d, 1)) {
    if (days.has(d)) {
      run++;
      if (run > best) best = run;
      continue;
    }
    if (d === today) break; // день ещё не закончился
    const next = addDays(d, 1);
    const bridged = run > 0
      && days.has(addDays(d, -1))
      && (days.has(next) || next === today)
      && !usedWeeks.has(weekStart(d));
    if (bridged) {
      usedWeeks.add(weekStart(d));
      frozen.push(d);
    } else {
      run = 0;
    }
  }

  return {
    current: run,
    best,
    frozen,
    freezeAvailable: !usedWeeks.has(weekStart(today)),
    activeToday: days.has(today),
  };
}

// Высшая открытая награда по числу дней (или null).
export function tierFor(days) {
  let tier = null;
  for (const t of STREAK_TIERS) if (days >= t.days) tier = t;
  return tier;
}

// Следующая цель: сколько дней до ближайшей награды.
export function nextTier(days) {
  return STREAK_TIERS.find((t) => days < t.days) || null;
}
