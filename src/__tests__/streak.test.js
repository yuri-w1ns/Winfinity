import { describe, it, expect } from 'vitest';
import { streakInfo, weekStart, tierFor, nextTier } from '../lib/streak';
import { addDays } from '../lib/gameRules';

// Чт 12.11.2026. Неделя: пн 09.11 — вс 15.11.
const today = '2026-11-12';
const range = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));

describe('серия с заморозкой', () => {
  it('неделя начинается с понедельника', () => {
    expect(weekStart('2026-11-12')).toBe('2026-11-09');
    expect(weekStart('2026-11-15')).toBe('2026-11-09');
    expect(weekStart('2026-11-09')).toBe('2026-11-09');
  });

  it('пусто — нули, заморозка доступна', () => {
    expect(streakInfo([], today)).toMatchObject({ current: 0, best: 0, freezeAvailable: true });
  });

  it('одиночный пропуск замораживается и тратит заморозку недели', () => {
    const info = streakInfo(['2026-11-09', '2026-11-11', '2026-11-12'], today);
    expect(info.current).toBe(3);
    expect(info.frozen).toEqual(['2026-11-10']);
    expect(info.freezeAvailable).toBe(false);
  });

  it('второй пропуск за неделю рвёт серию', () => {
    const info = streakInfo(['2026-11-09', '2026-11-11', '2026-11-13', '2026-11-14'], '2026-11-14');
    expect(info.current).toBe(2);
    expect(info.best).toBe(2);
  });

  it('пропуски в разные недели гасятся оба', () => {
    // вс 08.11 пропущен (прошлая неделя), ср 11.11 пропущен (эта неделя)
    const days = ['2026-11-06', '2026-11-07', '2026-11-09', '2026-11-10', '2026-11-12'];
    expect(streakInfo(days, today).current).toBe(5);
  });

  it('вчера пропуск, сегодня ещё ничего — серия жива, пока есть заморозка', () => {
    const info = streakInfo(['2026-11-09', '2026-11-10'], today);
    expect(info.current).toBe(2);
    expect(info.freezeAvailable).toBe(false);
    expect(info.activeToday).toBe(false);
  });

  it('лучшая серия запоминается после обрыва', () => {
    const days = [...range('2026-10-01', 10), '2026-11-12'];
    const info = streakInfo(days, today);
    expect(info.best).toBe(10);
    expect(info.current).toBe(1);
  });

  it('награды 7 / 30 / 100', () => {
    expect(tierFor(6)).toBeNull();
    expect(tierFor(7).id).toBe('bronze');
    expect(tierFor(45).id).toBe('silver');
    expect(tierFor(100).id).toBe('gold');
    expect(nextTier(7).days).toBe(30);
    expect(nextTier(100)).toBeNull();
  });
});
