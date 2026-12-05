import { describe, it, expect, vi } from 'vitest';
import { localNow, sendDueReminders, chunk, USER_CHUNK } from '../../api/push-cron.js';
import handler from '../../api/push-cron.js';

// Маленькая подделка Supabase: select / in / gte / or / update().eq / delete().eq.
// Запрос выполняется при await (then): так работают и цепочки update().eq().or().select().
function fakeDb(tables) {
  const ops = [];
  const queries = [];
  const from = (name) => {
    const q = {
      _filters: [],
      select() { return q; },
      in(col, vals) { queries.push({ name, inSize: vals.length }); q._filters.push((r) => vals.includes(r[col])); return q; },
      gte(col, v) { q._filters.push((r) => r[col] >= v); return q; },
      eq(col, v) { q._filters.push((r) => r[col] === v); return q; },
      // Понимает только вид «col.is.null,col.neq.value» — его и шлёт push-cron.
      or(expr) {
        const [[col], [, , value]] = expr.split(',').map((p) => p.split('.'));
        q._filters.push((r) => r[col] == null || r[col] !== value);
        return q;
      },
      order() { return q; },
      range(a, b) { q._range = [a, b]; return q; },
      update(patch) { q._patch = patch; return q; },
      delete() { q._delete = true; return q; },
      then(ok, fail) {
        const rows = tables[name].filter((r) => q._filters.every((f) => f(r)));
        if (q._patch) {
          rows.forEach((r) => Object.assign(r, q._patch));
          ops.push(['update', name, q._patch]);
          return Promise.resolve({ data: rows.map((r) => ({ ...r })), error: null }).then(ok, fail);
        }
        if (q._delete) {
          tables[name] = tables[name].filter((r) => !rows.includes(r));
          ops.push(['delete', name]);
          return Promise.resolve({ error: null }).then(ok, fail);
        }
        return Promise.resolve({ data: q._range ? rows.slice(q._range[0], q._range[1] + 1) : rows, error: null }).then(ok, fail);
      },
    };
    return q;
  };
  return { from, ops, tables, queries };
}

describe('push-cron', () => {
  it('localNow: дата и час в поясе человека', () => {
    const now = new Date('2026-11-12T04:30:00Z');
    expect(localNow('Asia/Ashgabat', now)).toEqual({ day: '2026-11-12', hour: 9 });
    expect(localNow('America/New_York', now)).toEqual({ day: '2026-11-11', hour: 23 });
    expect(localNow('Not/AZone', now)).toEqual({ day: '2026-11-12', hour: 4 });
  });

  it('утром шлёт список дел, второй раз в тот же день — нет', async () => {
    const db = fakeDb({
      push_subscriptions: [
        { endpoint: 'e1', user_id: 'u1', p256dh: 'p', auth: 'a', time_zone: 'Asia/Ashgabat' },
        { endpoint: 'e2', user_id: 'u2', p256dh: 'p', auth: 'a', time_zone: 'America/New_York' },
      ],
      items: [{ id: 't1', user_id: 'u1', title: 'Бег', icon: '🏃', completed: false, due_date: '2026-11-12' }],
      completions: [],
    });
    const send = vi.fn(async () => {});
    const now = new Date('2026-11-12T04:30:00Z'); // 9:30 в Ашхабаде, 23:30 в Нью-Йорке
    const r = await sendDueReminders(db, now, send);
    expect(r.sent).toBe(1);
    const payload = JSON.parse(send.mock.calls[0][1]);
    expect(payload.title).toBe('Гир: на сегодня 1 дело');
    expect(payload.body).toContain('Бег');
    expect(db.tables.push_subscriptions[0].last_morning).toBe('2026-11-12');
    expect((await sendDueReminders(db, now, send)).sent).toBe(0);
  });

  it('мёртвую подписку (410) удаляет', async () => {
    const db = fakeDb({
      push_subscriptions: [{ endpoint: 'e1', user_id: 'u1', p256dh: 'p', auth: 'a', time_zone: 'UTC' }],
      items: [{ id: 't1', user_id: 'u1', title: 'X', completed: false, due_date: '2026-11-12' }],
      completions: [],
    });
    const send = vi.fn(async () => { throw Object.assign(new Error('gone'), { statusCode: 410 }); });
    const r = await sendDueReminders(db, new Date('2026-11-12T09:10:00Z'), send);
    expect(r.removed).toBe(1);
    expect(db.tables.push_subscriptions).toHaveLength(0);
  });

  const eveningTitle = async (days) => {
    const db = fakeDb({
      push_subscriptions: [{ endpoint: 'e1', user_id: 'u1', p256dh: 'p', auth: 'a', time_zone: 'UTC' }],
      items: [],
      completions: days.map((day) => ({ user_id: 'u1', item_id: 'x', kind: 'done', day })),
    });
    const send = vi.fn(async () => {});
    await sendDueReminders(db, new Date('2026-11-12T19:05:00Z'), send);
    return JSON.parse(send.mock.calls[0][1]).title;
  };

  it('вечером без дел, заморозка недели есть — напоминает про серию мягко', async () => {
    expect(await eveningTitle(['2026-11-11'])).toBe('Гир: не забудь про серию 🔥');
  });

  it('вечером без дел, заморозка уже потрачена — «серия под угрозой»', async () => {
    // чт 12.11: пропуск во вторник уже съел заморозку недели
    expect(await eveningTitle(['2026-11-09', '2026-11-11'])).toContain('серия под угрозой');
  });

  it('500 человек в одном поясе: id уходят пачками, а не одним огромным адресом', async () => {
    const n = 500;
    const subs = Array.from({ length: n }, (_, i) => ({ endpoint: `e${i}`, user_id: `u${i}`, p256dh: 'p', auth: 'a', time_zone: 'UTC' }));
    const db = fakeDb({
      push_subscriptions: subs,
      items: subs.map((s) => ({ id: `t-${s.user_id}`, user_id: s.user_id, title: 'Дело', completed: false, due_date: '2026-11-12' })),
      completions: [],
    });
    const send = vi.fn(async () => {});
    const r = await sendDueReminders(db, new Date('2026-11-12T09:10:00Z'), send);
    expect(r.sent).toBe(n);
    const sizes = db.queries.filter((q) => q.inSize).map((q) => q.inSize);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(USER_CHUNK);
    // 60 uuid по 37 символов (с запятой) — меньше 2,3 КБ в адресе.
    expect(USER_CHUNK * 37).toBeLessThan(2300);
  });

  it('наложились два запуска: второй ничего не шлёт', async () => {
    const db = fakeDb({
      push_subscriptions: [{ endpoint: 'e1', user_id: 'u1', p256dh: 'p', auth: 'a', time_zone: 'UTC' }],
      items: [{ id: 't1', user_id: 'u1', title: 'X', completed: false, due_date: '2026-11-12' }],
      completions: [],
    });
    const send = vi.fn(async () => {});
    const now = new Date('2026-11-12T09:10:00Z');
    // Оба запуска прочитали подписки до того, как кто-то из них отметил отправку.
    const [a, b] = await Promise.all([sendDueReminders(db, now, send), sendDueReminders(db, now, send)]);
    expect(a.sent + b.sent).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('chunk режет список на части', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });

  it('без секрета — 401', async () => {
    const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    process.env.CRON_SECRET = 's';
    await handler({ headers: { authorization: 'Bearer nope' } }, res);
    expect(res.code).toBe(401);
    delete process.env.CRON_SECRET;
  });
});
