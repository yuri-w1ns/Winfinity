import { createId } from '../utils/id';
import { localDay, parseDay, isHabit, isDueOn, addDays, HABIT_PENALTY_LOOKBACK_DAYS } from './gameRules';
import { xpOf } from './itemLogic';

// Запись журнала выполнений для задачи или привычки.
export function completionForItem(item, now = new Date()) {
  return {
    id: createId(),
    itemId: item.id,
    questId: null,
    kind: 'done',
    day: localDay(now),
    completedAt: now.toISOString(),
    xp: xpOf(item),
    statType: item.statType ?? null,
    statBonus: item.statBonus ?? null,
    title: item.title ?? null,
  };
}

// Запись журнала для квеста дня.
export function completionForQuest(quest, now = new Date()) {
  return {
    id: createId(),
    itemId: null,
    questId: quest.id,
    kind: 'done',
    day: localDay(now),
    completedAt: now.toISOString(),
    xp: quest.xp,
    statType: quest.statType ?? null,
    statBonus: quest.statBonus ?? null,
    title: quest.title,
  };
}

// Настоящее выполнение (а не штраф за пропуск).
export const isDone = (c) => (c.kind ?? 'done') === 'done';

// Выполнена ли привычка в этот день.
export const isDoneOn = (completions, itemId, dayStr) =>
  completions.some((c) => isDone(c) && c.itemId === itemId && c.day === dayStr);

// Штраф за пропущенный день привычки: половина её награды.
export const penaltyXP = (item) => -Math.ceil((item.xpReward || 10) / 2);

// Штрафы за пропущенные дни привычек, которых ещё нет в журнале.
// Смотрим только последние HABIT_PENALTY_LOOKBACK_DAYS дней (сегодня не считается —
// день ещё не закончился), и не раньше дня создания привычки.
export function findMissedHabitPenalties(items, completions, today = localDay()) {
  const recorded = new Set(completions.filter((c) => c.itemId).map((c) => `${c.itemId}|${c.day}`));
  const penalties = [];
  for (const item of items.filter(isHabit)) {
    const createdDay = item.createdAt ? localDay(item.createdAt) : today;
    for (let i = 1; i <= HABIT_PENALTY_LOOKBACK_DAYS; i++) {
      const day = addDays(today, -i);
      if (day < createdDay) break;
      if (!isDueOn(item, day) || recorded.has(`${item.id}|${day}`)) continue;
      const noon = parseDay(day);
      noon.setHours(12);
      penalties.push({
        id: createId(),
        itemId: item.id,
        questId: null,
        kind: 'penalty',
        day,
        completedAt: noon.toISOString(),
        xp: penaltyXP(item),
        statType: null,
        statBonus: null,
        title: item.title ?? null,
      });
    }
  }
  return penalties;
}

// Как задача выглядит в списке сегодня: у привычки «выполнено» = отмечена сегодня.
export function withTodayState(item, completions, today = localDay()) {
  if (!isHabit(item)) return item;
  return { ...item, completed: isDoneOn(completions, item.id, today) };
}

// Серия привычки: сколько её дней подряд (только дни по расписанию) выполнено.
// Сегодняшний ещё не отмеченный день серию не рвёт — день не закончился.
export function habitStreak(item, completions, today = localDay()) {
  if (!isHabit(item)) return 0;
  const doneDays = new Set(completions.filter((c) => isDone(c) && c.itemId === item.id).map((c) => c.day));
  let streak = 0;
  let day = today;
  // Смотрим назад максимум на год.
  for (let i = 0; i < 366; i++, day = addDays(day, -1)) {
    if (!isDueOn(item, day)) continue;
    if (doneDays.has(day)) streak++;
    else if (day !== today) break;
  }
  return streak;
}

