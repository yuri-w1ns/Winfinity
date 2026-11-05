import { describe, it, expect } from 'vitest';
import { xpOf } from '../lib/itemLogic';
import { completionForItem } from '../lib/completions';

describe('опыт за цели', () => {
  it('цель даёт в 2,5 раза больше задачи того же размера', () => {
    expect(xpOf({ type: 'task', xpReward: 20 })).toBe(20);
    expect(xpOf({ type: 'goal', xpReward: 10 })).toBe(25);
    expect(xpOf({ type: 'goal', xpReward: 20 })).toBe(50);
    expect(xpOf({ type: 'goal', xpReward: 40 })).toBe(100);
  });
  it('в журнал уходит не больше 100 XP (ограничение базы)', () => {
    expect(completionForItem({ id: 'g', type: 'goal', xpReward: 40 }).xp).toBeLessThanOrEqual(100);
  });
});
