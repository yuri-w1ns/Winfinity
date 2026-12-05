import { describe, it, expect } from 'vitest';
import { buildHeatmap } from '../lib/heatmap';

const done = (day) => ({ kind: 'done', day, xp: 10 });
describe('buildHeatmap', () => {
  it('53 недели с понедельника, будущие дни пустые', () => {
    const m = buildHeatmap([], '2026-11-10'); // вторник
    expect(m.weeks).toHaveLength(53);
    expect(m.weeks.at(-1)[0].day).toBe('2026-11-09');
    expect(m.weeks.at(-1)[1].day).toBe('2026-11-10');
    expect(m.weeks.at(-1)[2]).toBeNull();
  });
  it('уровни, фокус и серии', () => {
    const c = [done('2026-11-08'), done('2026-11-09'), { kind: 'focus', day: '2026-11-09', minutes: 50 },
      done('2026-11-01'), { kind: 'penalty', day: '2026-11-05', xp: -5 }, { kind: 'done', day: '2026-11-07', questId: 'daily_bonus' }];
    const m = buildHeatmap(c, '2026-11-10');
    const cell = m.weeks.flat().find((x) => x?.day === '2026-11-09');
    expect(cell.count).toBe(3);
    expect(cell.level).toBe(2);
    // Серия — как в сайдбаре (streakInfo): 07, 08, 09 подряд, сегодня пусто, но серию не рвёт.
    expect(m.currentStreak).toBe(3);
    expect(m.bestStreak).toBe(3);
    expect(m.activeDays).toBe(3);
  });
  it('серия совпадает с сайдбаром: один пропуск в неделю заморожен', () => {
    // пн 02, вт 03 — пропуск — чт 05, пт 06: заморозка спасает серию (4 дня).
    const c = ['2026-11-02', '2026-11-03', '2026-11-05', '2026-11-06'].map(done);
    const m = buildHeatmap(c, '2026-11-06');
    expect(m.currentStreak).toBe(4);
  });
});
