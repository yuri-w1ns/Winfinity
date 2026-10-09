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
  const today = '2026-10-09';
  const done = (day) => ({ day, kind: 'done' });

  it('считает дни подряд, начиная с сегодня', () => {
    expect(calculateStreak([done('2026-10-09'), done('2026-10-08'), done('2026-10-07')], today)).toBe(3);
  });

  it('пропуск дня обрывает серию', () => {
    expect(calculateStreak([done('2026-10-09'), done('2026-10-07')], today)).toBe(1);
  });

  it('несколько выполнений в один день — один день серии', () => {
    expect(calculateStreak([done('2026-10-09'), done('2026-10-09'), done('2026-10-08')], today)).toBe(2);
  });

  it('сегодня ещё ничего не сделано — серия от вчера не сгорает', () => {
    expect(calculateStreak([done('2026-10-08'), done('2026-10-07')], today)).toBe(2);
  });

  it('штрафы за пропуск серию не продлевают', () => {
    expect(calculateStreak([{ day: '2026-10-09', kind: 'penalty' }], today)).toBe(0);
  });
});
