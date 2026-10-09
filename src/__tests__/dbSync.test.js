import { describe, it, expect, vi, beforeEach } from 'vitest';

// Подменяем клиент Supabase: проверяем, ЧТО отправляется в базу, без настоящей базы.
const upsert = vi.fn();
const del = vi.fn();
vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    from: () => ({
      upsert: (rows) => upsert(rows),
      delete: () => ({ in: (col, ids) => del(ids) }),
    }),
  },
}));

const { syncCollection, itemToRow } = await import('../lib/dbSync');

const toRow = (i) => ({ id: i.id, title: i.title });

describe('syncCollection', () => {
  beforeEach(() => {
    upsert.mockReset().mockResolvedValue({ error: null });
    del.mockReset().mockResolvedValue({ error: null });
  });

  it('отправляет только изменённые и новые строки', async () => {
    const a = { id: 'a', title: 'A' };
    const b = { id: 'b', title: 'B' };
    await syncCollection('items', [a, b], [a, { ...b, title: 'B2' }, { id: 'c', title: 'C' }], toRow);
    expect(upsert).toHaveBeenCalledWith([{ id: 'b', title: 'B2' }, { id: 'c', title: 'C' }]);
    expect(del).not.toHaveBeenCalled();
  });

  it('удаляет пропавшие строки', async () => {
    await syncCollection('items', [{ id: 'a' }, { id: 'b' }], [{ id: 'a' }], toRow);
    expect(upsert).not.toHaveBeenCalled();
    expect(del).toHaveBeenCalledWith(['b']);
  });

  it('ошибку базы бросает наружу, а не глотает', async () => {
    upsert.mockResolvedValue({ error: { message: 'violates check constraint' } });
    await expect(
      syncCollection('items', [], [{ id: 'a', title: 'A' }], toRow)
    ).rejects.toThrow('violates check constraint');
  });
});

describe('itemToRow', () => {
  it('зажимает награду перед отправкой в базу', () => {
    const row = itemToRow({ id: '1', title: 'T', xpReward: 5000, statBonus: 99 }, 'user-1', 'task');
    expect(row.xp_reward).toBe(100);
    expect(row.stat_bonus).toBe(10);
    expect(row.user_id).toBe('user-1');
    expect(row.type).toBe('task');
  });
});
