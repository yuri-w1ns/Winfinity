import { describe, it, expect } from 'vitest';
import { calculateStats, getTodayProgress } from '../utils/statsCalculator';
import { habitStreak, findMissedHabitPenalties, withTodayState, penaltyXP } from '../lib/completions';
import { pickDailyQuests } from '../lib/dailyQuests';
import { localDay, addDays, isDueOn } from '../lib/gameRules';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date('2026-10-09T12:00:00');
const at = (daysAgo) => new Date(now.getTime() - daysAgo * DAY).toISOString();
const bonus = (statType, statBonus, daysAgo) => ({
  kind: 'done', statType, statBonus, completedAt: at(daysAgo), day: localDay(at(daysAgo)),
});

describe('затухание характеристик', () => {
  it('свежий бонус засчитывается полностью', () => {
    expect(calculateStats([bonus('strength', 10, 0)], now).strength.current).toBe(10);
  });

  it('через период полураспада остаётся половина', () => {
    // Сила: полураспад 14 дней.
    expect(calculateStats([bonus('strength', 10, 14)], now).strength.current).toBe(5);
    // Здоровье тает быстрее: 7 дней.
    expect(calculateStats([bonus('health', 10, 7)], now).health.current).toBe(5);
  });

  it('потолок 100', () => {
    const many = Array.from({ length: 50 }, () => bonus('mind', 10, 0));
    expect(calculateStats(many, now).mind.current).toBe(100);
  });

  it('тренд вверх, если на этой неделе была работа', () => {
    expect(calculateStats([bonus('success', 5, 1)], now).success.trend).toBe('up');
  });

  it('«падает», если 3+ дня без активности', () => {
    expect(calculateStats([bonus('health', 10, 4)], now).health.fading).toBe(true);
    // Бонус 10 дней назад: неделю назад было больше, чем сейчас — тренд вниз.
    expect(calculateStats([bonus('health', 10, 10)], now).health.trend).toBe('down');
    expect(calculateStats([bonus('health', 10, 1)], now).health.fading).toBe(false);
  });
});

describe('привычки', () => {
  const today = '2026-10-09'; // пятница
  const daily = { id: 'h1', title: 'Зарядка', xpReward: 20, repeatDays: [0, 1, 2, 3, 4, 5, 6], createdAt: '2026-09-01T08:00:00' };
  const monWedFri = { ...daily, id: 'h2', repeatDays: [1, 3, 5] };
  const done = (itemId, day) => ({ itemId, day, kind: 'done' });

  it('по расписанию: пн/ср/пт не нужна в четверг', () => {
    expect(isDueOn(monWedFri, '2026-10-09')).toBe(true); // пт
    expect(isDueOn(monWedFri, '2026-10-08')).toBe(false); // чт
  });

  it('«выполнено» у привычки = отмечена сегодня', () => {
    expect(withTodayState(daily, [done('h1', today)], today).completed).toBe(true);
    expect(withTodayState(daily, [done('h1', '2026-10-08')], today).completed).toBe(false);
  });

  it('серия считает только дни по расписанию', () => {
    // пт, ср, пн подряд по расписанию пн/ср/пт = 3, хотя календарных дней 5.
    const log = [done('h2', '2026-10-09'), done('h2', '2026-10-07'), done('h2', '2026-10-05')];
    expect(habitStreak(monWedFri, log, today)).toBe(3);
  });

  it('сегодняшний неотмеченный день серию не рвёт', () => {
    expect(habitStreak(daily, [done('h1', '2026-10-08'), done('h1', '2026-10-07')], today)).toBe(2);
  });

  it('штраф за пропуск — половина награды, только за пропущенные дни', () => {
    const log = [done('h1', '2026-10-08')];
    const penalties = findMissedHabitPenalties([daily], log, today);
    const days = penalties.map((p) => p.day);
    expect(days).not.toContain('2026-10-08'); // выполнено
    expect(days).not.toContain(today); // день не закончился
    expect(days).toContain('2026-10-07');
    expect(penalties.every((p) => p.xp === penaltyXP(daily) && p.xp === -10)).toBe(true);
  });

  it('штрафы максимум за 7 дней и не раньше создания привычки', () => {
    expect(findMissedHabitPenalties([daily], [], today)).toHaveLength(7);
    const fresh = { ...daily, createdAt: '2026-10-07T10:00:00' };
    expect(findMissedHabitPenalties([fresh], [], today).map((p) => p.day)).toEqual(['2026-10-08', '2026-10-07']);
  });

  it('уже записанный штраф не дублируется', () => {
    const first = findMissedHabitPenalties([daily], [], today);
    expect(findMissedHabitPenalties([daily], first, today)).toHaveLength(0);
  });
});

describe('квесты дня', () => {
  const day = '2026-10-09';

  it('одинаковые для того же дня и пользователя', () => {
    const a = pickDailyQuests({ userId: 'u1', day });
    const b = pickDailyQuests({ userId: 'u1', day });
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
    expect(a).toHaveLength(3);
  });

  it('два квеста на самую слабую характеристику', () => {
    // Всё прокачано, кроме разума.
    const history = ['health', 'strength', 'success'].map((s) => ({
      kind: 'done', statType: s, statBonus: 10, day: addDays(day, -1), completedAt: '2026-10-08T12:00:00',
    }));
    const quests = pickDailyQuests({ userId: 'u1', day, completions: history });
    expect(quests.filter((q) => q.statType === 'mind')).toHaveLength(2);
  });

  it('отметки сегодня не меняют набор квестов', () => {
    const before = pickDailyQuests({ userId: 'u1', day });
    const todayDone = [{ kind: 'done', statType: 'mind', statBonus: 10, day, completedAt: '2026-10-09T10:00:00' }];
    const after = pickDailyQuests({ userId: 'u1', day, completions: todayDone });
    expect(after.map((q) => q.id)).toEqual(before.map((q) => q.id));
  });
});

describe('прогресс «Сегодня»', () => {
  const today = '2026-10-09';
  const habit = { id: 'h1', repeatDays: [5] }; // пятница
  const quests = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }];

  it('считает выполненное сегодня, а не созданное', () => {
    const completions = [
      { itemId: 'h1', day: today, kind: 'done' },
      { questId: 'q1', day: today, kind: 'done' },
      { itemId: 'task-1', day: today, kind: 'done' },
      { itemId: 'task-2', day: '2026-10-08', kind: 'done' }, // вчера — не считается
    ];
    // На сегодня: 1 привычка + 3 квеста + 1 разовая выполненная = 5; выполнено 3.
    expect(getTodayProgress({ items: [habit], completions, quests, today })).toMatchObject({ completed: 3, total: 5 });
  });

  it('бонус за квесты и штрафы не считаются делами', () => {
    const completions = [
      { questId: 'daily_bonus', day: today, kind: 'done' },
      { itemId: 'h1', day: today, kind: 'penalty' },
    ];
    expect(getTodayProgress({ items: [habit], completions, quests, today })).toMatchObject({ completed: 0, total: 4 });
  });
});
