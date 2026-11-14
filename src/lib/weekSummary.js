import { localDay, parseDay, addDays } from './gameRules';
import { isDone, isFocus } from './completions';
import { STAT_NAMES } from '../data/stats';

const DAY_NAMES = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

// Понедельник недели, в которую входит день.
export function weekStart(dayStr) {
  const d = parseDay(dayStr);
  const shift = (d.getDay() + 6) % 7; // пн=0 … вс=6
  return addDays(dayStr, -shift);
}

// Итоги недели, начинающейся с start ('YYYY-MM-DD', понедельник), и сравнение с прошлой.
export function weekSummary(completions, start) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const inWeek = new Set(days);
  const prevDays = new Set(Array.from({ length: 7 }, (_, i) => addDays(start, i - 7)));

  let xp = 0, prevXp = 0, done = 0, focusMinutes = 0;
  const xpByDay = new Map();
  const statGain = {};
  for (const c of completions) {
    if (prevDays.has(c.day)) prevXp += c.xp || 0;
    if (!inWeek.has(c.day)) continue;
    xp += c.xp || 0;
    xpByDay.set(c.day, (xpByDay.get(c.day) || 0) + (c.xp || 0));
    if (isDone(c)) done += 1;
    if (isFocus(c)) focusMinutes += c.minutes || 0;
    if (c.statType && c.statBonus > 0) statGain[c.statType] = (statGain[c.statType] || 0) + c.statBonus;
  }

  const [bestDay, bestXp] = [...xpByDay.entries()].sort((a, b) => b[1] - a[1])[0] || [null, 0];
  const [topStat, topStatGain] = Object.entries(statGain).sort((a, b) => b[1] - a[1])[0] || [null, 0];
  return {
    start,
    end: days[6],
    xp,
    prevXp,
    done,
    focusMinutes,
    activeDays: [...xpByDay.values()].filter((v) => v > 0).length,
    bestDay: bestDay && bestXp > 0 ? { day: bestDay, name: DAY_NAMES[parseDay(bestDay).getDay()], xp: bestXp } : null,
    topStat: topStat ? { id: topStat, name: STAT_NAMES[topStat], gain: topStatGain } : null,
  };
}

// Какую неделю показывать автоматически: в воскресенье — текущую, в понедельник — прошедшую.
export function summaryWeekFor(now = new Date()) {
  const today = localDay(now);
  const dow = now.getDay();
  if (dow === 0) return weekStart(today);
  if (dow === 1) return weekStart(addDays(today, -1));
  return null;
}

// Неделя с друзьями: XP каждого за неделю start…start+6 и твоё место.
// rows — ответ friends_overview (activity: [{ d, xp }]), myXp — твой XP за ту же неделю.
export function friendsWeek(rows, myXp, start) {
  const end = addDays(start, 6);
  const sumWeek = (activity) => Math.max(0, (activity || [])
    .filter((a) => a.d >= start && a.d <= end)
    .reduce((sum, a) => sum + (Number(a.xp) || 0), 0));
  const list = [
    { id: 'me', name: 'Ты', xp: Math.max(0, myXp), me: true },
    ...(rows || []).map((r) => ({ id: r.id, name: r.name || 'Друг', xp: sumWeek(r.activity), me: false })),
  ].sort((a, b) => b.xp - a.xp || (a.me ? -1 : b.me ? 1 : 0));
  const place = list.findIndex((r) => r.me) + 1;
  return { list, place, beaten: list.length - place, friends: list.length - 1 };
}
