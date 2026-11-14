import { describe, it, expect } from 'vitest';
import { shareLines } from '../lib/shareCard';

const s = { done: 12, activeDays: 5, focusMinutes: 90, bestDay: { name: 'среда', xp: 120 } };

describe('картинка итогов недели', () => {
  it('с друзьями показывает место, без друзей — лучший день', () => {
    expect(shareLines(s, { place: 2, friends: 3 }).at(-1)).toEqual(['2-е из 4', 'в рейтинге друзей']);
    expect(shareLines(s, null).at(-1)).toEqual(['+120 XP', 'лучший день — среда']);
  });

  it('без фокуса строки про фокус нет, склонение верное', () => {
    const lines = shareLines({ ...s, done: 1, focusMinutes: 0 }, null);
    expect(lines[0]).toEqual(['1', 'дело сделано']);
    expect(lines.some(([, l]) => l.includes('фокус'))).toBe(false);
  });
});
