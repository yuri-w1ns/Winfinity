import { describe, it, expect } from 'vitest';
import { toggleCompletion, updateSubtasks, createItem, applyItemEdit, eventToTask, dueDateLabel, guessFromTitle } from '../lib/itemLogic';

const now = new Date('2026-10-09T12:00:00Z');
const task = (extra = {}) => ({ id: '1', title: 'Бег', completed: false, xpReward: 20, subtasks: [], ...extra });

describe('toggleCompletion', () => {
  it('выполнение даёт +XP и ставит дату', () => {
    const { item, xpDelta } = toggleCompletion(task(), now);
    expect(item.completed).toBe(true);
    expect(item.completedAt).toBe(now.toISOString());
    expect(xpDelta).toBe(20);
  });

  it('отмена выполнения забирает тот же XP', () => {
    const { item, xpDelta } = toggleCompletion(task({ completed: true, completedAt: 'x' }), now);
    expect(item.completed).toBe(false);
    expect(item.completedAt).toBeNull();
    expect(xpDelta).toBe(-20);
  });

  it('отмечает все подзадачи вместе с задачей', () => {
    const { item } = toggleCompletion(task({ subtasks: [{ id: 'a', completed: false }, { id: 'b', completed: true }] }), now);
    expect(item.subtasks.every((s) => s.completed)).toBe(true);
  });

  it('не мутирует исходный объект', () => {
    const original = task();
    toggleCompletion(original, now);
    expect(original.completed).toBe(false);
  });
});

describe('updateSubtasks', () => {
  const withSubs = task({ subtasks: [{ id: 'a', completed: true }, { id: 'b', completed: false }] });
  const toggleB = (subs) => subs.map((s) => (s.id === 'b' ? { ...s, completed: !s.completed } : s));

  it('последняя отмеченная подзадача завершает задачу и даёт XP', () => {
    const { item, xpDelta } = updateSubtasks(withSubs, toggleB, now);
    expect(item.completed).toBe(true);
    expect(xpDelta).toBe(20);
  });

  it('снятая подзадача возвращает задачу в работу и забирает XP', () => {
    const done = updateSubtasks(withSubs, toggleB, now).item;
    const { item, xpDelta } = updateSubtasks(done, toggleB, now);
    expect(item.completed).toBe(false);
    expect(xpDelta).toBe(-20);
  });

  it('задача без подзадач не меняет статус', () => {
    const { item, xpDelta } = updateSubtasks(task({ completed: true }), (subs) => subs, now);
    expect(item.completed).toBe(true);
    expect(xpDelta).toBe(0);
  });
});

describe('createItem', () => {
  it('заполняет поля по умолчанию и ставит наверх списка', () => {
    const item = createItem({ title: 'Бит' }, { type: 'goal', items: [{ order: 0 }, { order: -3 }], now });
    expect(item).toMatchObject({
      title: 'Бит', type: 'goal', icon: '📝', folder: null, completed: false,
      order: -4, createdAt: now.toISOString(), statType: 'strength', repeatDays: null, subtasks: [],
    });
    expect(item.id).toBeTruthy();
  });

  it('режет награду до допустимой', () => {
    const item = createItem({ title: 'x', xpReward: 9999, statBonus: 999 }, { type: 'task' });
    expect(item.xpReward).toBeLessThanOrEqual(40);
    expect(item.statBonus).toBeLessThan(999);
  });
});

describe('applyItemEdit', () => {
  const base = { id: 'a', title: 'Old', xpReward: 10, statBonus: 1, statType: 'mind' };

  it('меняет невыполненную задачу', () => {
    expect(applyItemEdit({ ...base, completed: false }, { title: 'New', xpReward: 40, statType: 'health' }))
      .toMatchObject({ id: 'a', title: 'New', xpReward: 40, statType: 'health' });
  });

  it('у выполненной задачи награда не меняется (нельзя нафармить XP)', () => {
    const edited = applyItemEdit({ ...base, completed: true }, { title: 'New', xpReward: 40, statBonus: 3, statType: 'health' });
    expect(edited).toMatchObject({ title: 'New', xpReward: 10, statBonus: 1, statType: 'mind' });
  });
});

describe('события календаря и даты задач', () => {
  it('событие становится маленькой задачей на свой день', () => {
    const t = eventToTask({ id: 'e1', day: '2026-10-20', text: ' Зал ', completed: true, createdAt: '2026-10-01T00:00:00Z' });
    expect(t).toMatchObject({ id: 'e1', title: 'Зал', type: 'task', dueDate: '2026-10-20', completed: true, xpReward: 10, completedAt: '2026-10-01T00:00:00Z' });
  });

  it('подпись даты: сегодня, завтра, просрочено', () => {
    const today = '2026-10-17';
    expect(dueDateLabel({ dueDate: '2026-10-17' }, today)).toEqual({ text: 'сегодня', overdue: false });
    expect(dueDateLabel({ dueDate: '2026-10-18' }, today)).toEqual({ text: 'завтра', overdue: false });
    expect(dueDateLabel({ dueDate: '2026-10-10' }, today).overdue).toBe(true);
    expect(dueDateLabel({ dueDate: '2026-10-10', completed: true }, today).overdue).toBe(false);
    expect(dueDateLabel({ dueDate: null }, today)).toBeNull();
  });
});

describe('угадывание характеристики по названию', () => {
  it('находит по началу слова и не путает с серединой', () => {
    expect(guessFromTitle('Утренняя пробежка')).toEqual({ statType: 'strength', icon: '🏋️' });
    expect(guessFromTitle('Прогулка в парке')).toMatchObject({ statType: 'health' });
    expect(guessFromTitle('Прочитать главу по React')).toMatchObject({ statType: 'mind' });
    expect(guessFromTitle('Сделать бит в FL Studio')).toMatchObject({ statType: 'success' });
    expect(guessFromTitle('Уборка на кухне')).toMatchObject({ statType: 'strength' });
    expect(guessFromTitle('Позвонить маме')).toBeNull();
  });
});
