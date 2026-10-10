import { describe, it, expect } from 'vitest';
import {
  periodDays, dailySeries, summarize, byWeekday, byHour, statTotals, habitStats, moodImpact, buildInsights,
} from '../lib/analytics';

const today = '2026-10-09'; // пятница
const done = (day, extra = {}) => ({ kind: 'done', day, xp: 10, statType: 'mind', statBonus: 2, completedAt: `${day}T10:30:00`, ...extra });
const focus = (day, minutes = 25, extra = {}) => ({ kind: 'focus', day, minutes, xp: minutes / 5, statType: 'mind', statBonus: 1, completedAt: `${day}T15:00:00`, ...extra });
const penalty = (day) => ({ kind: 'penalty', day, xp: -10, itemId: 'h1', completedAt: `${day}T12:00:00` });

describe('аналитика', () => {
  it('период — последние n дней включая сегодня', () => {
    expect(periodDays(3, today)).toEqual(['2026-10-07', '2026-10-08', '2026-10-09']);
  });

  it('дневной ряд и сводка учитывают штрафы, фокус и игнорируют бонус квестов в «делах»', () => {
    const days = periodDays(3, today);
    const c = [done('2026-10-08'), focus('2026-10-08', 50), penalty('2026-10-09'), done('2026-10-09', { questId: 'daily_bonus', xp: 25 }), done('2026-10-01')];
    const series = dailySeries(c, days);
    expect(series[1]).toMatchObject({ xp: 20, done: 1, focus: 50 });
    expect(series[2]).toMatchObject({ xp: 15, done: 0, penalty: -10 });
    const s = summarize(c, [{ day: '2026-10-09', mood: 4 }, { day: '2026-10-08', mood: 2 }], days);
    expect(s).toMatchObject({ xp: 35, done: 1, focusMinutes: 50, activeDays: 1, penalties: 1, penaltyXP: -10, avgMood: 3, moodDays: 2 });
  });

  it('дни недели с понедельника, часы по локальному времени', () => {
    const days = periodDays(7, today);
    const c = [done('2026-10-05'), done('2026-10-05'), focus('2026-10-09'), penalty('2026-10-06')];
    const wd = byWeekday(c, days);
    expect(wd[0]).toEqual({ weekday: 1, label: 'Пн', count: 2 });
    expect(wd[4].count).toBe(1); // пятница
    expect(wd[1].count).toBe(0); // штраф не дело
    const h = byHour(c, days);
    expect(h[10].count).toBe(2);
    expect(h[15].count).toBe(1);
  });

  it('прокачка по характеристикам', () => {
    expect(statTotals([done(today), focus(today, 25, { statType: 'health' })], [today])).toEqual({ health: 1, strength: 0, mind: 2, success: 0 });
  });

  it('привычки: сегодняшний невыполненный день не считается пропуском', () => {
    const habit = { id: 'h1', title: 'Зарядка', repeatDays: [0, 1, 2, 3, 4, 5, 6], createdAt: '2026-10-01T08:00:00' };
    const days = periodDays(7, today);
    const [stats] = habitStats([habit], [done('2026-10-08', { itemId: 'h1' })], days, today);
    expect(stats).toMatchObject({ due: 6, done: 1 });
  });

  it('связь с настроением требует минимум двух дней в группе', () => {
    const days = periodDays(4, today);
    const c = [done('2026-10-06'), done('2026-10-06'), done('2026-10-07'), done('2026-10-07'), done('2026-10-08')];
    const moods = [
      { day: '2026-10-06', mood: 5 }, { day: '2026-10-07', mood: 4 },
      { day: '2026-10-08', mood: 1 }, { day: '2026-10-09', mood: 2 },
    ];
    const impact = moodImpact(c, moods, days);
    expect(impact.goodMood).toMatchObject({ days: 2, done: 2 });
    expect(impact.badMood).toMatchObject({ days: 2, done: 0.5 });
    expect(impact.highEnergy).toBeNull();

    const texts = buildInsights({ completions: c, moods, items: [], days, today }).map((i) => i.text).join('\n');
    expect(texts).toContain('в 4,0× больше дел');
  });

  it('без данных выводов нет', () => {
    expect(buildInsights({ completions: [], moods: [], items: [], days: periodDays(7, today), today })).toEqual([]);
  });
});
