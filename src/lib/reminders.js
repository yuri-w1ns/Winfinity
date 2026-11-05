import { localDay, isHabit, isDueOn } from './gameRules';
import { isDoneOn } from './completions';
import { plural } from './plural';

// Напоминания Гира: утром — что на сегодня, вечером — что ещё не сделано.
// Только чистые функции: что сказать и когда. Как доставить — в useReminders.

export const MORNING_HOUR = 9;
export const EVENING_HOUR = 19;

// Дела, которые относятся к сегодняшнему дню и ещё не выполнены.
export function pendingToday(items, completions, today = localDay()) {
  return items.filter((item) => {
    if (isHabit(item)) return isDueOn(item, today) && !isDoneOn(completions, item.id, today);
    if (item.completed || !item.dueDate) return false;
    return item.dueDate <= today; // сегодняшние и просроченные
  });
}

const names = (list) => {
  const shown = list.slice(0, 3).map((i) => `${i.icon || '•'} ${i.title}`).join(', ');
  return list.length > 3 ? `${shown} и ещё ${list.length - 3}` : shown;
};

// kind: 'morning' | 'evening'. Возвращает { title, body } или null, если говорить нечего.
export function buildReminder(kind, items, completions, today = localDay()) {
  const list = pendingToday(items, completions, today);
  if (!list.length) return null;
  const n = list.length;
  if (kind === 'morning') {
    return { title: `Гир: на сегодня ${n} ${plural(n, 'дело', 'дела', 'дел')}`, body: names(list) };
  }
  return { title: `Гир: ещё ${n} ${plural(n, 'дело', 'дела', 'дел')} ждут тебя`, body: names(list) };
}

// Какое напоминание пора отправить сейчас (одно в день каждого вида).
export function dueReminderKind(now, sent) {
  const today = localDay(now);
  const h = now.getHours();
  if (h >= EVENING_HOUR && sent.evening !== today) return 'evening';
  if (h >= MORNING_HOUR && h < EVENING_HOUR && sent.morning !== today) return 'morning';
  return null;
}
