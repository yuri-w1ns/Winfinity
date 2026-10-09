import { describe, it, expect } from 'vitest';
import { clampXP, clampStatBonus } from '../lib/gameRules';
import { calculateLevel, getLevelProgress, calculateStreak } from '../utils/statsCalculator';

describe('ограничения наград', () => {
  it('XP зажимается в 1..100', () => {
    expect(clampXP(99999)).toBe(100);
    expect(clampXP(-5)).toBe(1);
    expect(clampXP('35')).toBe(35);
    expect(clampXP('abc')).toBe(10);
  });

  it('бонус характеристики зажимается в 1..10', () => {
    expect(clampStatBonus(50)).toBe(10);
    expect(clampStatBonus(0)).toBe(1);
    expect(clampStatBonus(NaN)).toBe(1);
  });
});

describe('уровни', () => {
  it('уровень растёт по формуле sqrt(XP/100) + 1', () => {
    expect(calculateLevel(0)).toBe(1);
    expect(calculateLevel(99)).toBe(1);
    expect(calculateLevel(100)).toBe(2);
    expect(calculateLevel(400)).toBe(3);
  });

  it('прогресс уровня от 0 до 100', () => {
    expect(getLevelProgress(0)).toBe(0);
    expect(getLevelProgress(250)).toBe(50); // уровень 2: от 100 до 400 XP
  });
});

describe('серия дней', () => {
  const daysAgo = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return { completed: true, completedAt: d.toISOString() };
  };

  it('считает дни подряд, начиная с сегодня', () => {
    expect(calculateStreak([daysAgo(0), daysAgo(1), daysAgo(2)])).toBe(3);
  });

  it('пропуск дня обрывает серию', () => {
    expect(calculateStreak([daysAgo(0), daysAgo(2)])).toBe(1);
  });

  it('несколько задач в один день — один день серии', () => {
    expect(calculateStreak([daysAgo(0), daysAgo(0), daysAgo(1)])).toBe(2);
  });
});
