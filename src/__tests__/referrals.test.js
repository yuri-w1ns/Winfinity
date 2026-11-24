import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('../lib/supabaseClient', () => ({ supabase: {} }));
const { referralBonuses, referralText, REFERRAL_TARGET, REFERRAL_INVITER_XP, REFERRAL_INVITEE_XP } = await import('../lib/referrals');

const status = {
  invited: [{ id: 'f1', name: 'Аня', deeds: 3 }, { id: 'f2', name: 'Боря', deeds: 2 }],
  inviter: { id: 'p1', name: 'Вася', deeds: 3 },
};

describe('referralBonuses', () => {
  it('даёт бонус за каждого, кто сделал первые дела, и новичку', () => {
    const b = referralBonuses(status, 'me', []);
    expect(b.map((x) => [x.questId, x.xp, x.kind])).toEqual([
      ['invite:f1', REFERRAL_INVITER_XP, 'inviter'],
      ['invite:me', REFERRAL_INVITEE_XP, 'invitee'],
    ]);
  });

  it('не даёт бонус повторно', () => {
    const done = [{ questId: 'invite:f1' }, { questId: 'invite:me' }];
    expect(referralBonuses(status, 'me', done)).toEqual([]);
  });

  it('без приглашений пусто', () => {
    expect(referralBonuses({ invited: [], inviter: null }, 'me', [])).toEqual([]);
    expect(referralBonuses(null, 'me', [])).toEqual([]);
  });

  it('текст тоста', () => {
    const [a, b] = referralBonuses(status, 'me', []);
    expect(referralText(a)).toContain('Аня');
    expect(referralText(b)).toContain('Вася');
  });
});

describe('schema.sql: награда за приглашение', () => {
  const schema = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');
  // Действует последняя версия check_completion в схеме.
  const sql = schema.slice(schema.lastIndexOf('create or replace function public.check_completion()'));
  it('те же числа, что в клиенте', () => {
    expect(sql).toContain(`inviter_xp constant int := ${REFERRAL_INVITER_XP}`);
    expect(sql).toContain(`invitee_xp constant int := ${REFERRAL_INVITEE_XP}`);
    expect(sql).toContain(`invite_target constant int := ${REFERRAL_TARGET}`);
  });
  it('бонус за приглашение не съедает лимит квестов дня', () => {
    expect(sql.match(/not like 'invite:%'/g)).toHaveLength(2);
  });
});
