// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

const writes = [];
vi.mock('../lib/supabaseClient', () => {
  const builder = (table) => {
    const q = {
      select: () => q, order: () => q, eq: () => q, limit: () => q,
      range: () => Promise.resolve({ data: [], error: null }),
      maybeSingle: () => Promise.resolve({ data: { name: 'W1ns', total_xp: 0 }, error: null }),
      then: (resolve) => resolve({ data: [], error: null }),
      upsert: (rows, opts) => { writes.push({ table, rows, opts }); return Promise.resolve({ error: null }); },
      insert: (rows) => { writes.push({ table, rows }); return Promise.resolve({ error: null }); },
      delete: () => ({ in: () => Promise.resolve({ error: null }) }),
    };
    return q;
  };
  return { supabase: { from: builder }, isSupabaseConfigured: true };
});
const { useAppStore } = await import('../store/useAppStore');
const { importableCompletions, hasGuestData } = await import('../lib/guestImport');
const { localDay } = await import('../lib/gameRules');

describe('перенос из демо в аккаунт', () => {
  it('из истории берёт только вчера/сегодня и без штрафов', () => {
    const now = new Date('2026-11-05T12:00:00');
    const list = [
      { id: 'a', day: '2026-11-05', kind: 'done' },
      { id: 'b', day: '2026-11-04', kind: 'focus' },
      { id: 'c', day: '2026-11-01', kind: 'done' },
      { id: 'd', day: '2026-11-05', kind: 'penalty' },
    ];
    expect(importableCompletions(list, now).map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('переносит папки, задачи и свежие отметки, потом чистит демо-ключи', async () => {
    const today = localDay();
    localStorage.setItem('winfinity_guest_folders', JSON.stringify([{ id: 'f1', name: 'Работа', icon: '💼' }]));
    localStorage.setItem('winfinity_guest_items', JSON.stringify([
      { id: 't1', type: 'task', title: 'Зал', folder: 'f1', xpReward: 10, statType: 'strength', statBonus: 1, subtasks: [] },
    ]));
    localStorage.setItem('winfinity_guest_completions', JSON.stringify([
      { id: 'c1', itemId: 't1', day: today, kind: 'done', xp: 10, completedAt: new Date().toISOString() },
      { id: 'c2', itemId: 't1', day: '2020-01-01', kind: 'done', xp: 10, completedAt: '2020-01-01T00:00:00Z' },
    ]));
    expect(hasGuestData()).toBe(true);

    await useAppStore.getState().load({ id: 'u9', email: 'x@test.dev' });
    writes.length = 0;
    const res = await useAppStore.getState().importGuestData();

    expect(res).toMatchObject({ ok: true, items: 1, xp: 10 });
    expect(writes.map((w) => w.table)).toEqual(['folders', 'items', 'completions']);
    expect(writes[2].rows).toMatchObject({ id: 'c1', user_id: 'u9' });
    const s = useAppStore.getState();
    expect(s.tasks.map((t) => t.title)).toEqual(['Зал']);
    expect(s.totalXP).toBe(10);
    expect(localStorage.getItem('winfinity_guest_items')).toBeNull();
    expect(hasGuestData()).toBe(false);
  });
});
