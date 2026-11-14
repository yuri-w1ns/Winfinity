import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: {} }));
const { leagueMove, leagueWeekXp, leagueResult, daysLeftInWeek, LEAGUE_DAILY_CAP } = await import('../lib/leagues');

describe('лиги недели', () => {
  it('в группе из 30: пятеро вверх, пятеро вниз', () => {
    expect(leagueMove(5, 30, 100, 1)).toBe(1);
    expect(leagueMove(6, 30, 100, 1)).toBe(0);
    expect(leagueMove(25, 30, 10, 1)).toBe(0);
    expect(leagueMove(26, 30, 10, 1)).toBe(-1);
  });

  it('в маленькой группе двигается не больше трети', () => {
    // 12 человек: 4 вверх, 4 вниз (как проверено на базе)
    expect(leagueMove(4, 12, 45, 1)).toBe(1);
    expect(leagueMove(5, 12, 40, 1)).toBe(0);
    expect(leagueMove(9, 12, 20, 1)).toBe(-1);
    // вдвоём: первый вверх, второй остаётся
    expect(leagueMove(1, 2, 10, 0)).toBe(1);
    expect(leagueMove(2, 2, 5, 1)).toBe(0);
  });

  it('с нулём опускаешься, из Бронзы ниже некуда, из Алмаза выше некуда', () => {
    expect(leagueMove(1, 1, 0, 2)).toBe(-1);
    expect(leagueMove(30, 30, 0, 0)).toBe(0);
    expect(leagueMove(1, 30, 500, 4)).toBe(0);
  });

  it('XP недели: не больше 200 в день, штрафы и прошлая неделя не в зачёт', () => {
    const today = '2026-11-14'; // суббота, неделя с 9.11
    const completions = [
      { day: '2026-11-09', xp: 100 }, { day: '2026-11-09', xp: 100 }, { day: '2026-11-09', xp: 100 },
      { day: '2026-11-10', xp: 40 }, { day: '2026-11-10', xp: -20 },
      { day: '2026-11-08', xp: 100 },
    ];
    expect(leagueWeekXp(completions, today)).toBe(LEAGUE_DAILY_CAP + 40);
    expect(leagueWeekXp([], today)).toBe(0);
  });

  it('сколько дней до конца недели', () => {
    expect(daysLeftInWeek('2026-11-14')).toBe(2);
    expect(daysLeftInWeek('2026-11-15')).toBe(1);
    expect(daysLeftInWeek('2026-11-09')).toBe(7);
  });

  it('итог прошлой недели', () => {
    expect(leagueResult({ joined: false })).toBeNull();
    expect(leagueResult({ joined: true, tier: 0, prev_tier: null, prev_rank: null })).toBeNull();
    expect(leagueResult({ joined: true, tier: 2, prev_tier: 1, prev_rank: 1, prev_size: 12 }))
      .toEqual({ move: 1, text: '1-е место из 12 на прошлой неделе. Ты поднялся в лигу «Золото»' });
    expect(leagueResult({ joined: true, tier: 0, prev_tier: 1, prev_rank: 11, prev_size: 12 }).move).toBe(-1);
    expect(leagueResult({ joined: true, tier: 1, prev_tier: 1, prev_rank: 6, prev_size: 12 }).move).toBe(0);
  });
});
