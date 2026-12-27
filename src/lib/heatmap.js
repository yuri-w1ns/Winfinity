import { addDays, localDay, parseDay } from './gameRules';
import { isDone, isFocus } from './completions';
import { streakInfo } from './streak';
import { activeDays } from '../utils/statsCalculator';

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

// Карта активности за год (как на GitHub): столбец — неделя с понедельника,
// клетка — день. Активность дня = выполненные дела + фокус (25 минут = одно дело).
export function buildHeatmap(completions, today = localDay(), weeksCount = 53) {
  const score = new Map();
  for (const c of completions) {
    let add = 0;
    if (isDone(c) && c.questId !== 'daily_bonus') add = 1;
    else if (isFocus(c)) add = (c.minutes || 0) / 25;
    if (add) score.set(c.day, (score.get(c.day) || 0) + add);
  }

  const todayDate = parseDay(today);
  const mondayOffset = (todayDate.getDay() + 6) % 7; // сколько дней прошло с понедельника
  const start = addDays(today, -(mondayOffset + (weeksCount - 1) * 7));

  const weeks = [];
  const months = [];
  let lastMonth = -1;
  for (let w = 0; w < weeksCount; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(start, w * 7 + d);
      if (day > today) { week.push(null); continue; }
      const count = Math.round((score.get(day) || 0) * 10) / 10;
      week.push({ day, count, level: count === 0 ? 0 : count < 2 ? 1 : count < 4 ? 2 : count < 7 ? 3 : 4 });
    }
    const month = parseDay(addDays(start, w * 7)).getMonth();
    if (month !== lastMonth) { months.push({ index: w, label: MONTHS[month] }); lastMonth = month; }
    weeks.push(week);
  }

  // Серии — та же формула, что в сайдбаре (с заморозкой одного пропуска в неделю):
  // раньше здесь была своя, и аналитика показывала другую серию, чем профиль.
  const flat = weeks.flat().filter(Boolean);
  const streak = streakInfo(activeDays(completions), today);

  return { weeks, months, activeDays: flat.filter((c) => c.count > 0).length, bestStreak: streak.best, currentStreak: streak.current };
}
