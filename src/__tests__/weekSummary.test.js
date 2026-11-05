import { describe, it, expect } from 'vitest';
import { weekStart, weekSummary, summaryWeekFor } from '../lib/weekSummary';

describe('итоги недели', () => {
  it('неделя начинается с понедельника', () => {
    expect(weekStart('2026-11-05')).toBe('2026-11-02'); // чт → пн
    expect(weekStart('2026-11-08')).toBe('2026-11-02'); // вс → тот же пн
    expect(weekStart('2026-11-02')).toBe('2026-11-02');
  });

  it('считает опыт, дела, фокус, лучший день и сравнение', () => {
    const c = [
      { day: '2026-11-03', kind: 'done', xp: 10, statType: 'mind', statBonus: 1 },
      { day: '2026-11-03', kind: 'focus', xp: 5, minutes: 25, statType: 'mind', statBonus: 1 },
      { day: '2026-11-05', kind: 'done', xp: 40, statType: 'strength', statBonus: 3 },
      { day: '2026-10-28', kind: 'done', xp: 20 }, // прошлая неделя
    ];
    const s = weekSummary(c, '2026-11-02');
    expect(s).toMatchObject({ xp: 55, prevXp: 20, done: 2, focusMinutes: 25, activeDays: 2 });
    expect(s.bestDay).toMatchObject({ day: '2026-11-05', name: 'четверг', xp: 40 });
    expect(s.topStat).toMatchObject({ id: 'strength', gain: 3 });
  });

  it('автопоказ: в воскресенье и понедельник', () => {
    expect(summaryWeekFor(new Date(2026, 10, 8))).toBe('2026-11-02'); // вс
    expect(summaryWeekFor(new Date(2026, 10, 9))).toBe('2026-11-02'); // пн → прошлая
    expect(summaryWeekFor(new Date(2026, 10, 5))).toBeNull();
  });
});
