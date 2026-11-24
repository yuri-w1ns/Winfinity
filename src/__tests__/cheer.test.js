import { describe, it, expect, vi } from 'vitest';
import { pushCheer } from '../../api/cheer.js';

// Подделка Supabase под запросы pushCheer.
function fakeDb(tables) {
  const from = (name) => {
    const q = { f: [] };
    const rows = () => tables[name].filter((r) => q.f.every((fn) => fn(r)));
    Object.assign(q, {
      select() { return q; },
      update(patch) { q.patch = patch; return q; },
      delete() { q.del = true; return q; },
      eq(c, v) { q.f.push((r) => r[c] === v); return q.del ? q.run() : q; },
      gte(c, v) { q.f.push((r) => r[c] >= v); return q; },
      limit() { return q; },
      maybeSingle() { return Promise.resolve({ data: rows()[0] || null, error: null }); },
      run() { tables[name] = tables[name].filter((r) => !q.f.every((fn) => fn(r))); return Promise.resolve({ error: null }); },
      then(ok) {
        const hit = rows();
        if (q.patch) hit.forEach((r) => Object.assign(r, q.patch));
        return Promise.resolve({ data: hit.map((r) => ({ ...r })), error: null }).then(ok);
      },
    });
    return q;
  };
  return { from, tables };
}

const now = () => new Date().toISOString();

describe('пуш огонька', () => {
  it('шлёт пуш на все устройства друга один раз', async () => {
    const db = fakeDb({
      cheers: [{ from_user: 'me', to_user: 'fr', emoji: '🔥', pushed: false, created_at: now() }],
      profiles: [{ id: 'me', name: 'W1ns' }],
      push_subscriptions: [{ user_id: 'fr', endpoint: 'a' }, { user_id: 'fr', endpoint: 'b' }, { user_id: 'x', endpoint: 'c' }],
    });
    const send = vi.fn().mockResolvedValue();
    expect(await pushCheer(db, 'me', 'fr', send)).toEqual({ sent: 2 });
    expect(JSON.parse(send.mock.calls[0][1])).toMatchObject({ title: '🔥 W1ns', body: 'Красава!', url: '/friends' });
    // Второй вызов — огонёк уже «отпушен», ничего не шлём.
    expect(await pushCheer(db, 'me', 'fr', send)).toEqual({ sent: 0 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('без огонька ничего не шлёт и чистит мёртвые подписки', async () => {
    const db = fakeDb({
      cheers: [{ from_user: 'me', to_user: 'fr', emoji: '💪', pushed: false, created_at: now() }],
      profiles: [],
      push_subscriptions: [{ user_id: 'fr', endpoint: 'dead' }],
    });
    expect(await pushCheer(db, 'stranger', 'fr', vi.fn())).toEqual({ sent: 0 });
    const send = vi.fn().mockRejectedValue({ statusCode: 410 });
    expect(await pushCheer(db, 'me', 'fr', send)).toEqual({ sent: 0 });
    expect(db.tables.push_subscriptions).toEqual([]);
  });
});
