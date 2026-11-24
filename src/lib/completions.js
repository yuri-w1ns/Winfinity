import { createId } from '../utils/id';
import {
  localDay, parseDay, isHabit, isDueOn, addDays, HABIT_PENALTY_LOOKBACK_DAYS,
  focusXP, FOCUS_STAT_BONUS, FOCUS_DEFAULT_STAT,
} from './gameRules';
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

// Запись журнала для завершённой фокус-сессии (помодоро).
// Качает характеристику привязанной задачи, а без задачи — Разум.
export function completionForFocus({ minutes, item = null, endedAt = new Date() }) {
  return {
    id: createId(),
    itemId: item?.id ?? null,
    questId: null,
    kind: 'focus',
    day: localDay(endedAt),
    completedAt: new Date(endedAt).toISOString(),
    xp: focusXP(minutes),
    statType: item?.statType ?? FOCUS_DEFAULT_STAT,
    statBonus: FOCUS_STAT_BONUS,
    title: item?.title ?? null,
    minutes,
  };
}

// Настоящее выполнение (а не штраф за пропуск и не фокус-сессия).
export const isDone = (c) => (c.kind ?? 'done') === 'done';
export const isFocus = (c) => c.kind === 'focus';
// Бонусы (все квесты дня, испытание, парный квест, отряд, приглашение) — это награда,
// а не отдельное дело: в счётчики «сделано дел» и «квесты дня» они не идут.
const BONUS_QUEST = /^(daily_bonus$|challenge:|duo:|squad:|invite:)/;
export const isBonus = (c) => Boolean(c.questId) && BONUS_QUEST.test(c.questId);
// Настоящее дело: задача, привычка или квест дня.
export const isDeed = (c) => isDone(c) && !isBonus(c);
// Активность дня для серии: выполнение или фокус-сессия (но не штраф).
export const isActivity = (c) => c.kind !== 'penalty';

// Сколько минут фокуса уже набрано в этот день.
export const focusMinutesOn = (completions, dayStr) =>
  completions.filter((c) => isFocus(c) && c.day === dayStr).reduce((sum, c) => sum + (c.minutes || 0), 0);

// Выполнена ли привычка в этот день.
export const isDoneOn = (completions, itemId, dayStr) =>
  completions.some((c) => isDone(c) && c.itemId === itemId && c.day === dayStr);

// Штраф за пропущенный день привычки: половина её награды.
export const penaltyXP = (item) => -Math.ceil((item.xpReward || 10) / 2);

// Штрафы за пропущенные дни привычек, которых ещё нет в журнале.
// Смотрим только последние HABIT_PENALTY_LOOKBACK_DAYS дней (сегодня не считается —
// день ещё не закончился), и не раньше дня создания привычки.
export function findMissedHabitPenalties(items, completions, today = localDay()) {
  const recorded = new Set(completions.filter((c) => c.itemId && !isFocus(c)).map((c) => `${c.itemId}|${c.day}`));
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
  return { ...habitSubtasksOn(item, today), completed: isDoneOn(completions, item.id, today) };
}

// Подзадачи привычки тоже «на сегодня»: галочка помнит день, когда её поставили,
// и на следующий день привычка снова начинается с пустых подзадач.
export function habitSubtasksOn(item, day) {
  if (!item.subtasks?.length) return item;
  return {
    ...item,
    subtasks: item.subtasks.map((s) => ({ ...s, completed: Boolean(s.completed && s.day === day) })),
  };
}

// Все подзадачи отмечены (и они вообще есть).
export const allSubtasksDone = (item) =>
  Boolean(item.subtasks?.length) && item.subtasks.every((s) => s.completed);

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

