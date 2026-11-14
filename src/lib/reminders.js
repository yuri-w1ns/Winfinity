// Напоминания Гира: утром — что на сегодня, вечером — что ещё не сделано.
// Только чистые функции: что сказать и когда. Как доставить — в useReminders
// (пока сайт открыт) и в api/push-cron.js (пуш, когда сайт закрыт).
// Импорты с .js: этот файл подключает и серверная функция Vercel, а Node
// требует точные пути. gameRules и plural сами ничего не импортируют.
import { localDay, isHabit, isDueOn, addDays } from './gameRules.js';
import { plural } from './plural.js';
import { streakInfo } from './streak.js';

export const MORNING_HOUR = 9;
export const EVENING_HOUR = 19;
// Позже этих часов напоминание того же вида уже не шлём: в 18:50 «доброе утро» ни к чему.
export const MORNING_UNTIL = 12;
export const EVENING_UNTIL = 23;

const done = (c) => (c.kind ?? 'done') === 'done';
const doneOn = (completions, itemId, day) => completions.some((c) => done(c) && c.itemId === itemId && c.day === day);
const anythingOn = (completions, day) => completions.some((c) => (done(c) || c.kind === 'focus') && c.day === day);

// Дела, которые относятся к сегодняшнему дню и ещё не выполнены.
export function pendingToday(items, completions, today = localDay()) {
  return items.filter((item) => {
    if (isHabit(item)) return isDueOn(item, today) && !doneOn(completions, item.id, today);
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
  const n = list.length;
  if (kind === 'morning') {
    if (!n) return null;
    return { title: `Гир: на сегодня ${n} ${plural(n, 'дело', 'дела', 'дел')}`, body: names(list) };
  }
  // Вчера ты был в деле, а сегодня ещё ничего — серия под угрозой, это важнее списка дел.
  const streakAtRisk = !anythingOn(completions, today) && anythingOn(completions, addDays(today, -1));
  if (n && streakAtRisk) {
    return { title: 'Гир: серия сгорит в полночь 🔥', body: `Хватит одного дела. Например: ${names(list.slice(0, 1))}` };
  }
  if (n) return { title: `Гир: ещё ${n} ${plural(n, 'дело', 'дела', 'дел')} ждут тебя`, body: names(list) };
  // Дел с датой нет, но серия под угрозой.
  if (streakAtRisk) {
    const days = new Set(completions.filter((c) => c.kind !== 'penalty').map((c) => c.day));
    // Сервер грузит журнал только за последние дни, поэтому длину серии не пишем.
    if (streakInfo(days, today).freezeAvailable) {
      return { title: 'Гир: не забудь про серию 🔥', body: 'Сегодня пока ни одного дела. Заморозка недели прикроет пропуск, но лучше сохрани её: сделай хоть одно.' };
    }
    return { title: 'Гир: серия под угрозой 🔥', body: 'Сегодня пока ни одного дела, а заморозка этой недели уже потрачена. Сделай хоть одно до полуночи, чтобы не потерять серию.' };
  }
  return null;
}

// Какое напоминание пора отправить: по часу в часовом поясе человека и дате,
// когда это напоминание уже уходило (одно в день каждого вида).
export function reminderKindAt(hour, today, sent) {
  if (hour >= EVENING_HOUR && hour < EVENING_UNTIL && sent.evening !== today) return 'evening';
  if (hour >= MORNING_HOUR && hour < MORNING_UNTIL && sent.morning !== today) return 'morning';
  return null;
}

export const dueReminderKind = (now, sent) => reminderKindAt(now.getHours(), localDay(now), sent);
