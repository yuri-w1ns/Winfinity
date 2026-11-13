import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: null }));

import { challengeActions } from '../lib/challenges';

const list = [
  { id: '1', from_user: 'a', to_user: 'me', title: 'Новое', status: 'pending' },
  { id: '2', from_user: 'a', to_user: 'me', title: 'Принял, сделал', status: 'accepted', item_id: 't2' },
  { id: '3', from_user: 'a', to_user: 'me', title: 'Принял, не сделал', status: 'accepted', item_id: 't3' },
  { id: '4', from_user: 'me', to_user: 'a', title: 'Друг выполнил', status: 'done' },
  { id: '5', from_user: 'me', to_user: 'a', title: 'Бонус уже взят', status: 'done' },
  { id: '6', from_user: 'me', to_user: 'a', title: 'Моё, ждёт', status: 'pending' },
];
const completions = [
  { itemId: 't2', kind: 'done' },
  { itemId: 't3', kind: 'penalty' },
  { questId: 'challenge:5', kind: 'done' },
];

describe('испытания', () => {
  it('раскладывает по действиям', () => {
    const { incoming, toFinish, bonuses } = challengeActions(list, 'me', completions);
    expect(incoming.map((c) => c.id)).toEqual(['1']);
    expect(toFinish.map((c) => c.id)).toEqual(['2']);
    expect(bonuses.map((c) => c.id)).toEqual(['4']);
  });
  it('пустой список не ломается', () => {
    expect(challengeActions(undefined, 'me', [])).toEqual({ incoming: [], toFinish: [], bonuses: [] });
  });
});
