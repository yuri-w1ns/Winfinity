import { describe, it, expect } from 'vitest';
import { bossForWeek, bossHp, bossFight, currentBoss, bossHistory, BOSSES, BOSS_MIN_HP, BOSS_MAX_HP } from '../lib/boss';
import { addDays } from '../lib/gameRules';

// Чт 12.11.2026, неделя с пн 09.11.
const today = '2026-11-12';
const monday = '2026-11-09';
const c = (day, xp, t = '12:00') => ({ day, xp, kind: xp < 0 ? 'penalty' : 'done', completedAt: `${day}T${t}:00` });

describe('босс недели', () => {
  it('на каждую неделю свой босс, по кругу', () => {
    const seen = new Set(Array.from({ length: BOSSES.length }, (_, i) => bossForWeek(addDays(monday, 7 * i)).id));
    expect(seen.size).toBe(BOSSES.length);
    expect(bossForWeek(monday)).toBe(bossForWeek(addDays(monday, 7 * BOSSES.length)));
  });

  it('новичку — минимальное здоровье', () => {
    expect(bossHp([], monday)).toBe(BOSS_MIN_HP);
  });

  it('здоровье от средней активной недели, пустые недели не считаются', () => {
    const hist = [c('2026-11-02', 300), c('2026-10-26', 500)]; // 2 активные недели, среднее 400
    expect(bossHp(hist, monday)).toBe(340); // 400 × 0.85
  });

  it('здоровье ограничено сверху', () => {
    const hist = [0, 1, 2, 3].map((i) => c(addDays('2026-11-02', -7 * i), 5000));
    expect(bossHp(hist, monday)).toBe(BOSS_MAX_HP);
  });

  it('XP этой недели бьёт, штраф лечит, прошлые недели не в счёт', () => {
    const f = bossFight([c('2026-11-09', 60), c('2026-11-10', -10), c('2026-11-01', 999)], monday, today);
    // прошлая неделя с 999 XP поднимает здоровье, но урона не наносит
    expect(f.damage).toBe(50);
    expect(f.defeated).toBe(false);
    expect(f.daysLeft).toBe(4); // чт, пт, сб, вс
  });

  it('победа фиксирует момент удара, штраф после победы её не отменяет', () => {
    const f = currentBoss([c('2026-11-09', 100, '10:00'), c('2026-11-10', 60, '11:00'), c('2026-11-11', -20)], today);
    expect(f.hp).toBe(150);
    expect(f.defeated).toBe(true);
    expect(f.defeatedAt).toBe('2026-11-10T11:00:00');
  });

  it('история: трофей за прошлую неделю', () => {
    const hist = bossHistory([c('2026-11-03', 200), c('2026-11-10', 10)], today);
    expect(hist.map((f) => [f.monday, f.defeated, f.finished])).toEqual([
      ['2026-11-02', true, true],
      ['2026-11-09', false, false],
    ]);
  });
});
