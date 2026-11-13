import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: {} }));

import { duelScore, duelsByFriend, incomingDuels } from '../lib/duels';

// 13.11.2026 — пятница, неделя с 9.11.
const TODAY = '2026-11-13';
const mine = [
  { day: '2026-11-09', xp: 50 },
  { day: '2026-11-12', xp: 40 },
  { day: '2026-11-12', xp: -10 }, // штраф
  { day: '2026-11-08', xp: 500 }, // прошлая неделя
];
const hers = [{ d: '2026-11-10', xp: 70 }, { d: '2026-11-02', xp: 30 }];

describe('счёт дуэли', () => {
  it('считает XP только за неделю дуэли, штрафы вычитаются', () => {
    expect(duelScore('2026-11-09', mine, hers, TODAY)).toMatchObject({ me: 80, them: 70, lead: 'me', finished: false, daysLeft: 3 });
  });
  it('прошлая неделя закончена', () => {
    expect(duelScore('2026-11-02', mine, hers, TODAY)).toMatchObject({ me: 500, them: 30, finished: true, daysLeft: 0 });
  });
});

describe('дуэли по друзьям', () => {
  const duels = [
    { user_a: 'a', user_b: 'me', week: '2026-11-09', created_by: 'a', created_at: '2026-11-09T10:00:00Z' },
    { user_a: 'a', user_b: 'me', week: '2026-11-02', created_by: 'me', created_at: '2026-11-02T10:00:00Z' },
    { user_a: 'gone', user_b: 'me', week: '2026-11-09', created_by: 'gone', created_at: '2026-11-09T10:00:00Z' },
  ];
  it('текущая дуэль и итог прошлых; бывших друзей пропускаем', () => {
    const map = duelsByFriend(duels, 'me', mine, new Map([['a', hers]]), TODAY);
    expect(map.get('a').current).toMatchObject({ me: 80, them: 70, byMe: false });
    expect(map.get('a')).toMatchObject({ wins: 1, losses: 0, draws: 0 });
    expect(map.has('gone')).toBe(false);
  });
  it('новые вызовы — только от друга и после последней проверки', () => {
    expect(incomingDuels(duels, 'me', '2026-11-05T00:00:00Z').map((d) => d.user_a)).toEqual(['a', 'gone']);
    expect(incomingDuels(duels, 'me', '2026-11-10T00:00:00Z')).toEqual([]);
  });
});
