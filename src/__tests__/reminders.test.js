import { describe, it, expect } from 'vitest';
import { pendingToday, buildReminder, dueReminderKind } from '../lib/reminders';

const today = '2026-11-05'; // четверг

describe('напоминания Гира', () => {
  const items = [
    { id: 'a', title: 'Позвонить', dueDate: '2026-11-04', completed: false },       // просрочено
    { id: 'b', title: 'Зал', repeatDays: [4], completed: false },                    // привычка на чт
    { id: 'c', title: 'Сделано', dueDate: today, completed: true },
    { id: 'd', title: 'Завтра', dueDate: '2026-11-06', completed: false },
    { id: 'e', title: 'Без даты', completed: false },
  ];

  it('берёт сегодняшние, просроченные и привычки на сегодня', () => {
    expect(pendingToday(items, [], today).map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('привычка, отмеченная сегодня, не напоминается', () => {
    const done = [{ itemId: 'b', day: today, kind: 'done' }];
    expect(pendingToday(items, done, today).map((i) => i.id)).toEqual(['a']);
  });

  it('вечером серия под угрозой важнее списка дел', () => {
    const yesterday = [{ itemId: 'x', day: '2026-11-04', kind: 'done' }];
    const r = buildReminder('evening', items, yesterday, today);
    expect(r.title).toBe('Гир: серия сгорит в полночь 🔥');
    expect(r.body).toContain('Позвонить');
    // Сегодня уже было дело — обычный список.
    expect(buildReminder('evening', items, [...yesterday, { itemId: 'y', day: today, kind: 'done' }], today).title).toBe('Гир: ещё 2 дела ждут тебя');
  });

  it('текст с правильным склонением, пусто — молчим', () => {
    expect(buildReminder('morning', items, [], today).title).toBe('Гир: на сегодня 2 дела');
    expect(buildReminder('evening', [], [], today)).toBeNull();
  });

  it('утром одно, вечером другое, по разу в день', () => {
    const at = (h) => new Date(2026, 10, 5, h, 0);
    expect(dueReminderKind(at(8), {})).toBeNull();
    expect(dueReminderKind(at(10), {})).toBe('morning');
    expect(dueReminderKind(at(10), { morning: today })).toBeNull();
    expect(dueReminderKind(at(20), { morning: today })).toBe('evening');
    expect(dueReminderKind(at(20), { evening: today })).toBeNull();
  });
});
