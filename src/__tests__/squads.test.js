import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: {} }));
const { squadProgress, squadQuestId, SQUAD_TARGET_PER_MEMBER } = await import('../lib/squads');

const TODAY = '2026-11-14'; // неделя с 9.11

describe('цель отряда', () => {
  it('цель — 250 XP на каждого, считается вместе', () => {
    const p = squadProgress({ members: [{ id: 'a', xp: 300 }, { id: 'b', xp: 150 }] }, [], TODAY);
    expect(p).toMatchObject({ total: 450, target: 2 * SQUAD_TARGET_PER_MEMBER, reached: false, claimed: false });
    expect(p.members[0].id).toBe('a');
  });

  it('взята, когда набрали вместе, но не в одиночку', () => {
    expect(squadProgress({ members: [{ id: 'a', xp: 400 }, { id: 'b', xp: 100 }] }, [], TODAY).reached).toBe(true);
    expect(squadProgress({ members: [{ id: 'a', xp: 999 }] }, [], TODAY).reached).toBe(false);
  });

  it('бонус этой недели уже забран', () => {
    const done = [{ questId: squadQuestId('2026-11-09') }];
    expect(squadProgress({ members: [] }, done, TODAY).claimed).toBe(true);
    expect(squadProgress({ members: [] }, [{ questId: 'squad:2026-11-02' }], TODAY).claimed).toBe(false);
  });
});
