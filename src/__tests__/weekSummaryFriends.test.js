import { describe, it, expect } from 'vitest';
import { friendsWeek } from '../lib/weekSummary';

describe('итоги недели с друзьями', () => {
  const rows = [
    { id: 'a', name: 'Аня', activity: [{ d: '2026-11-09', xp: 200 }, { d: '2026-11-15', xp: 50 }, { d: '2026-11-16', xp: 999 }] },
    { id: 'm', name: null, activity: [{ d: '2026-11-10', xp: 40 }, { d: '2026-11-11', xp: -60 }] },
  ];

  it('считает XP только за эту неделю, место и скольких обогнал', () => {
    const w = friendsWeek(rows, 120, '2026-11-09');
    expect(w.list.map((r) => [r.name, r.xp])).toEqual([['Аня', 250], ['Ты', 120], ['Друг', 0]]);
    expect(w).toMatchObject({ place: 2, beaten: 1, friends: 2 });
  });

  it('при равном XP ты выше', () => {
    expect(friendsWeek(rows, 250, '2026-11-09').place).toBe(1);
  });
});
