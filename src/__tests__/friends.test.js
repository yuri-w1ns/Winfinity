import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: {} }));

import { normalizeCode, friendSummary, friendError, inviteLink, cheersMessage } from '../lib/friends';

// 13.11.2026 — пятница, неделя началась 9.11.
const TODAY = '2026-11-13';

describe('код друга', () => {
  it('приводит любой ввод к виду XXX-XXX', () => {
    expect(normalizeCode('k7m2qx')).toBe('K7M-2QX');
    expect(normalizeCode(' K7M 2QX ')).toBe('K7M-2QX');
    expect(normalizeCode('k7m-2qx')).toBe('K7M-2QX');
  });
  it('не принимает слишком короткий или длинный код', () => {
    expect(normalizeCode('K7M2Q')).toBe('');
    expect(normalizeCode('K7M2QXX')).toBe('');
    expect(normalizeCode(null)).toBe('');
  });
  it('ссылка ведёт в раздел друзей с кодом', () => {
    expect(inviteLink('K7M-2QX', 'https://x.app')).toBe('https://x.app/friends?code=K7M-2QX');
  });
});

describe('сводка по другу', () => {
  const row = {
    id: 'f1', name: 'Аня', avatar: null, total_xp: 450, friends_since: '2026-11-01',
    activity: [
      { d: '2026-11-06', xp: 100, n: 3 }, // прошлая неделя — в недельный опыт не идёт
      { d: '2026-11-10', xp: 40, n: 2 },
      { d: '2026-11-11', xp: 30, n: 1 },
      // 12.11 пропуск — заморозка недели спасает серию
      { d: '2026-11-13', xp: 50, n: 2 },
    ],
  };

  it('считает опыт с понедельника, дела за сегодня и серию с заморозкой', () => {
    const s = friendSummary(row, TODAY);
    expect(s.weekXp).toBe(120);
    expect(s.today).toBe(2);
    expect(s.streak).toBe(3); // 10, 11, 13 — 12-е заморожено и не считается, как у тебя
    expect(s.level).toBeGreaterThan(1);
  });

  it('день только со штрафом не продлевает серию', () => {
    const s = friendSummary({ ...row, activity: [{ d: TODAY, xp: -10, n: 0 }] }, TODAY);
    expect(s.streak).toBe(0);
    expect(s.today).toBe(0);
    expect(s.weekXp).toBe(0);
  });

  it('пустой друг не ломает экран', () => {
    const s = friendSummary({ id: 'x' }, TODAY);
    expect(s).toMatchObject({ name: 'Герой', streak: 0, today: 0, weekXp: 0, level: 1 });
  });
});

describe('ошибки', () => {
  it('переводит коды ошибок базы на человеческий', () => {
    expect(friendError({ message: 'code_not_found' })).toMatch(/нет/);
    expect(friendError({ message: 'own_code' })).toMatch(/собственный/);
    expect(friendError({ message: 'Could not find the function public.add_friend' })).toMatch(/friends\.sql/);
    expect(friendError(new Error('fetch failed'))).toMatch(/интернет/);
  });
});

describe('огоньки', () => {
  it('отмечает, что другу уже дали огонёк сегодня', () => {
    expect(friendSummary({ id: 'a', cheered_on: TODAY }, TODAY).cheeredToday).toBe(true);
    expect(friendSummary({ id: 'a', cheered_on: '2026-11-12' }, TODAY).cheeredToday).toBe(false);
  });
  it('текст тоста для одного и нескольких друзей', () => {
    expect(cheersMessage([{ name: 'Аня', emoji: '🔥' }])).toBe('Аня: 🔥 Красава!');
    expect(cheersMessage([{ name: 'Аня', emoji: '🔥' }, { name: 'Аня', emoji: '💪' }])).toBe('Аня: 💪 Погнали вместе!');
    expect(cheersMessage([{ name: 'Аня', emoji: '🔥' }, { name: 'Макс', emoji: '🔥' }, { name: 'Оля', emoji: '👏' }]))
      .toBe('Аня и ещё 2 подбодрили тебя 🔥');
    expect(cheersMessage([])).toBe('');
  });
});
