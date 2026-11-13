import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: null }));

import { duoState, myDuoCount } from '../lib/duo';

const DAY = '2026-11-13';
const done = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ day: DAY, kind: 'done', itemId: `t${i}`, ...extra }));

describe('парный квест', () => {
  it('считает только выполненные дела этого дня', () => {
    const list = [...done(2), { day: DAY, kind: 'focus', itemId: 'x' }, { day: DAY, kind: 'done', questId: 'q' }, { day: '2026-11-12', kind: 'done', itemId: 'y' }];
    expect(myDuoCount(list, DAY)).toBe(2);
  });
  it('этапы: нет напарника → ждём → идёт → готово → забрал', () => {
    expect(duoState(null, [], DAY).stage).toBe('none');
    expect(duoState({ partner: 'a', mutual: false, theirs: 0 }, [], DAY).stage).toBe('waiting');
    expect(duoState({ partner: 'a', mutual: true, theirs: 3 }, done(2), DAY).stage).toBe('active');
    expect(duoState({ partner: 'a', mutual: true, theirs: 3 }, done(3), DAY).stage).toBe('ready');
    expect(duoState({ partner: 'a', mutual: true, theirs: 3 }, [...done(3), { questId: `duo:${DAY}` }], DAY).stage).toBe('claimed');
  });
});
