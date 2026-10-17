import { localDay, addDays, parseDay, isDueOn, isHabit, STAT_KEYS } from './gameRules';
import { isDone, isFocus } from './completions';
import { STAT_NAMES } from '../data/stats';

// ============================================================
//  Аналитика: чистые функции над журналом выполнений и настроением.
//  «Что» — что и сколько сделано, «где» — какие характеристики качаются,
//  «когда» — дни недели и часы, «почему» — связь с настроением и энергией.
// ============================================================

// Дни периода: последние n дней, включая сегодня, от старых к новым.
export function periodDays(n, today = localDay()) {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

// Понедельник первым: так привычнее, чем американское воскресенье.
export const WEEKDAYS_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
export const WEEKDAY_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
export const WEEKDAY_LONG = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

const inPeriod = (completions, days) => {
  const set = new Set(days);
  return completions.filter((c) => set.has(c.day));
};

// Активность = выполнение или фокус (штрафы и бонус квестов не считаем «делом»).
const isAction = (c) => isDone(c) || isFocus(c);

// По дням: опыт (с учётом штрафов), число выполнений, минуты фокуса.
export function dailySeries(completions, days) {
  const byDay = new Map(days.map((d) => [d, { day: d, xp: 0, done: 0, focus: 0, penalty: 0 }]));
  for (const c of completions) {
    const row = byDay.get(c.day);
    if (!row) continue;
    row.xp += c.xp || 0;
    if (isDone(c) && c.questId !== 'daily_bonus') row.done++;
    if (isFocus(c)) row.focus += c.minutes || 0;
    if (c.kind === 'penalty') row.penalty += c.xp || 0;
  }
  return [...byDay.values()];
}

export function summarize(completions, moods, days) {
  const series = dailySeries(completions, days);
  const periodMoods = moods.filter((m) => days.includes(m.day));
  const penalties = inPeriod(completions, days).filter((c) => c.kind === 'penalty');
  return {
    xp: series.reduce((s, d) => s + d.xp, 0),
    done: series.reduce((s, d) => s + d.done, 0),
    focusMinutes: series.reduce((s, d) => s + d.focus, 0),
    activeDays: series.filter((d) => d.done > 0 || d.focus > 0).length,
    penalties: penalties.length,
    penaltyXP: penalties.reduce((s, c) => s + c.xp, 0),
    avgMood: periodMoods.length ? periodMoods.reduce((s, m) => s + m.mood, 0) / periodMoods.length : null,
    moodDays: periodMoods.length,
  };
}

// Сколько дел по дням недели (в порядке пн..вс).
export function byWeekday(completions, days) {
  const counts = new Map(WEEKDAYS_MON_FIRST.map((w) => [w, 0]));
  for (const c of inPeriod(completions, days)) {
    if (isAction(c)) counts.set(parseDay(c.day).getDay(), counts.get(parseDay(c.day).getDay()) + 1);
  }
  return WEEKDAYS_MON_FIRST.map((w) => ({ weekday: w, label: WEEKDAY_SHORT[w], count: counts.get(w) }));
}

// Сколько дел по часам суток (по локальному времени отметки).
export function byHour(completions, days) {
  const counts = Array(24).fill(0);
  for (const c of inPeriod(completions, days)) {
    if (isAction(c) && c.completedAt) counts[new Date(c.completedAt).getHours()]++;
  }
  return counts.map((count, hour) => ({ hour, label: String(hour), count }));
}

// Сколько очков получила каждая характеристика за период.
export function statTotals(completions, days) {
  const totals = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  for (const c of inPeriod(completions, days)) {
    if (c.statType in totals && c.statBonus) totals[c.statType] += c.statBonus;
  }
  return totals;
}

// Привычки: сколько раз нужно было, сколько сделано. Сегодня считаем, только если уже сделано.
export function habitStats(items, completions, days, today = localDay()) {
  return items.filter(isHabit).map((item) => {
    const createdDay = item.createdAt ? localDay(item.createdAt) : days[0];
    const doneDays = new Set(completions.filter((c) => isDone(c) && c.itemId === item.id).map((c) => c.day));
    let due = 0;
    let done = 0;
    for (const day of days) {
      if (day < createdDay || !isDueOn(item, day)) continue;
      if (day === today && !doneDays.has(day)) continue;
      due++;
      if (doneDays.has(day)) done++;
    }
    return { id: item.id, title: item.title, icon: item.icon, due, done, rate: due ? done / due : null };
  }).filter((h) => h.due > 0).sort((a, b) => a.rate - b.rate);
}

// Средние по группам дней настроения/энергии. Группа без 2+ дней — недостаточно данных.
function groupAverage(series, moods, pick, test) {
  const byDay = new Map(series.map((d) => [d.day, d]));
  const rows = moods.filter((m) => byDay.has(m.day) && m[pick] != null && test(m[pick])).map((m) => byDay.get(m.day));
  return rows.length >= 2 ? { days: rows.length, done: avg(rows.map((r) => r.done)), focus: avg(rows.map((r) => r.focus)) } : null;
}
const avg = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

export function moodImpact(completions, moods, days) {
  const series = dailySeries(completions, days);
  return {
    goodMood: groupAverage(series, moods, 'mood', (v) => v >= 4),
    badMood: groupAverage(series, moods, 'mood', (v) => v <= 2),
    highEnergy: groupAverage(series, moods, 'energy', (v) => v >= 4),
    lowEnergy: groupAverage(series, moods, 'energy', (v) => v <= 2),
  };
}

const ratio = (a, b) => (b > 0 ? a / b : null);
const fmtRatio = (r) => r.toFixed(1).replace('.', ',');

// Готовые выводы простыми словами. Только то, что подтверждается данными.
export function buildInsights({ completions, moods, items, days, today = localDay() }) {
  const out = [];
  const s = summarize(completions, moods, days);
  if (s.done + s.focusMinutes === 0) return out;

  const weekdays = byWeekday(completions, days);
  const best = weekdays.reduce((a, b) => (b.count > a.count ? b : a));
  const worst = weekdays.reduce((a, b) => (b.count < a.count ? b : a));
  if (best.count > 0 && best.count >= worst.count * 2 && days.length >= 14) {
    out.push({ icon: '📅', text: `Самый продуктивный день — ${WEEKDAY_LONG[best.weekday]}, самый слабый — ${WEEKDAY_LONG[worst.weekday]}.` });
  }

  // Пик: час с наибольшей суммой «час до + час + час после» (сглаживаем шум).
  const hours = byHour(completions, days).map((h) => h.count);
  const windowSum = (h) => (hours[h - 1] ?? 0) + hours[h] + (hours[h + 1] ?? 0);
  const peak = hours.reduce((best, _, h) => (windowSum(h) > windowSum(best) ? h : best), 0);
  if (windowSum(peak) >= 3) out.push({ icon: '⏰', text: `Пик активности — около ${peak}:00. Ставь сложное на это время.` });

  const stats = statTotals(completions, days);
  const ranked = Object.entries(stats).sort((a, b) => a[1] - b[1]);
  const [weakKey, weakVal] = ranked[0];
  const [strongKey, strongVal] = ranked[ranked.length - 1];
  if (strongVal > 0 && weakVal * 3 <= strongVal) {
    out.push({ icon: '⚖️', text: `${STAT_NAMES[weakKey]} почти не качается (${weakVal} против ${strongVal} у характеристики «${STAT_NAMES[strongKey]}»). Добавь пару дел на неё.` });
  }

  const impact = moodImpact(completions, moods, days);
  const moodR = impact.goodMood && impact.badMood && ratio(impact.goodMood.done, impact.badMood.done);
  if (moodR && moodR >= 1.3) {
    out.push({ icon: '💭', text: `В дни с хорошим настроением ты делаешь в ${fmtRatio(moodR)}× больше дел, чем в плохие.` });
  }
  const energyR = impact.highEnergy && impact.lowEnergy && ratio(impact.highEnergy.focus, impact.lowEnergy.focus);
  if (energyR && energyR >= 1.3) {
    out.push({ icon: '⚡', text: `При высокой энергии фокуса в ${fmtRatio(energyR)}× больше. Сон и спорт окупаются.` });
  }

  const habits = habitStats(items, completions, days, today);
  const weakest = habits[0];
  if (weakest && weakest.due >= 3 && weakest.rate < 0.5) {
    out.push({ icon: '🔁', text: `Привычка «${weakest.title}» выполняется только в ${Math.round(weakest.rate * 100)}% дней. Может, сделать её проще или реже?` });
  }

  if (s.penalties > 0) {
    out.push({ icon: '💸', text: `Пропуски привычек стоили ${Math.abs(s.penaltyXP)} XP за период.` });
  }
  if (s.moodDays < Math.min(5, days.length)) {
    out.push({ icon: '📝', text: 'Отмечай настроение каждый день: так появятся выводы «почему».' });
  }
  return out;
}

// Разбор одного дня для экрана настроения: что сделано, сколько опыта,
// какие характеристики выросли и что осталось несделанным.
export function dayDetails({ day, completions, items, moods, today = localDay() }) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const titleOf = (c) => c.title || byId.get(c.itemId)?.title || 'Без названия';
  const iconOf = (c) => byId.get(c.itemId)?.icon ?? null;
  const dayCompletions = completions.filter((c) => c.day === day);

  const done = dayCompletions
    .filter(isDone)
    .map((c) => ({ id: c.id, title: titleOf(c), icon: iconOf(c), xp: c.xp || 0, quest: !!c.questId }));
  const focus = dayCompletions.filter(isFocus);
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  for (const c of dayCompletions) if (c.statType in stats && c.statBonus) stats[c.statType] += c.statBonus;

  // Несделанное: штрафы за пропущенные привычки, задачи с датой на этот день,
  // а сегодня — ещё и привычки, которые пока не отмечены.
  const missed = dayCompletions
    .filter((c) => c.kind === 'penalty')
    .map((c) => ({ id: c.id, title: titleOf(c), icon: iconOf(c), xp: c.xp || 0 }));
  const doneIds = new Set(dayCompletions.filter(isDone).map((c) => c.itemId));
  const missedIds = new Set(dayCompletions.filter((c) => c.kind === 'penalty').map((c) => c.itemId));
  for (const item of items) {
    if (doneIds.has(item.id) || missedIds.has(item.id)) continue;
    const habitDueToday = day === today && isHabit(item) && isDueOn(item, day)
      && (!item.createdAt || localDay(item.createdAt) <= day);
    const taskDue = !isHabit(item) && !item.completed && item.dueDate === day;
    if (habitDueToday || taskDue) missed.push({ id: item.id, title: item.title, icon: item.icon ?? null, xp: 0, pending: day >= today });
  }

  return {
    day,
    mood: moods.find((m) => m.day === day) ?? null,
    xp: dayCompletions.reduce((s, c) => s + (c.xp || 0), 0),
    done,
    focusMinutes: focus.reduce((s, c) => s + (c.minutes || 0), 0),
    focusSessions: focus.length,
    stats,
    missed,
  };
}
