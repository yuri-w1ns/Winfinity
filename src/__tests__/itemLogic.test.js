import { describe, it, expect } from 'vitest';
import { toggleCompletion, updateSubtasks } from '../lib/itemLogic';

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
