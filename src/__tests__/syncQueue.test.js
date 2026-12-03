import { describe, it, expect, vi } from 'vitest';
import { createSyncQueue, isTransient, throwOnError } from '../lib/syncQueue';

const netErr = () => new TypeError('Failed to fetch');
const ruleErr = () => Object.assign(new Error('violates row-level security policy'), { status: 403 });

function setup() {
  const states = [];
  const q = createSyncQueue({ delays: [0, 0], onState: (s) => states.push(s) });
  return { q, states, last: () => states[states.length - 1] };
}

describe('isTransient', () => {
  it('сеть и 5xx — временные, правила базы — нет', () => {
    expect(isTransient(netErr())).toBe(true);
    expect(isTransient({ message: 'x', status: 503 })).toBe(true);
    expect(isTransient({ message: 'x', status: 429 })).toBe(true);
    expect(isTransient(ruleErr())).toBe(false);
    expect(isTransient({ message: 'duplicate key', code: '23505', status: 409 })).toBe(false);
  });

  it('throwOnError переносит статус ответа в ошибку', () => {
    expect(() => throwOnError({ error: { message: 'boom' }, status: 502 })).toThrow();
    try { throwOnError({ error: { message: 'boom' }, status: 502 }); } catch (e) { expect(isTransient(e)).toBe(true); }
    expect(throwOnError({ error: null })).toBeUndefined();
  });
});

describe('очередь синхронизации', () => {
  it('записи идут строго по порядку', async () => {
    const { q } = setup();
    const log = [];
    q.push(async () => { await new Promise((r) => setTimeout(r, 5)); log.push(1); });
    q.push(async () => { log.push(2); });
    await q.settle();
    expect(log).toEqual([1, 2]);
  });

  it('временный сбой повторяется и запись доходит', async () => {
    const { q, states } = setup();
    let calls = 0;
    await q.push(async () => { calls += 1; if (calls < 3) throw netErr(); });
    expect(calls).toBe(3);
    expect(states.some((s) => s.error)).toBe(false);
  });

  it('ошибка правил не повторяется: показывается, очередь идёт дальше', async () => {
    const { q, last } = setup();
    const write = vi.fn(() => Promise.reject(ruleErr()));
    const next = vi.fn(() => Promise.resolve());
    q.push(write);
    await q.push(next);
    expect(write).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
    expect(last().error).toMatch(/row-level/);
    expect(q.pendingCount()).toBe(0);
  });

  it('без связи записи паркуются по порядку и дописываются повтором', async () => {
    const { q, last } = setup();
    let online = false;
    const saved = [];
    const write = (name) => async () => { if (!online) throw netErr(); saved.push(name); };
    q.push(write('задача'));
    q.push(write('отметка'));
    await q.settle();
    expect(saved).toEqual([]);
    expect(q.pendingCount()).toBe(2);
    expect(q.hasUnsaved()).toBe(true);
    expect(last()).toMatchObject({ pending: 2 });
    expect(last().error === undefined || /связ/.test(last().error) || last().error === null).toBe(true);

    online = true;
    await q.retry();
    expect(saved).toEqual(['задача', 'отметка']);
    expect(q.pendingCount()).toBe(0);
    expect(q.hasUnsaved()).toBe(false);
    expect(last()).toMatchObject({ pending: 0 });
  });

  it('пока есть запаркованные, новая запись встаёт за ними, а не обгоняет', async () => {
    const { q } = setup();
    let online = false;
    const saved = [];
    q.push(async () => { if (!online) throw netErr(); saved.push('первая'); });
    await q.settle();
    online = true;
    await q.push(async () => { saved.push('вторая'); });
    expect(saved).toEqual([]); // вторая ждёт первую
    await q.retry();
    expect(saved).toEqual(['первая', 'вторая']);
  });

  it('смена аккаунта выбрасывает записи прошлого пользователя', async () => {
    const { q } = setup();
    const write = vi.fn(() => Promise.reject(netErr()));
    await q.push(write);
    expect(q.pendingCount()).toBe(1);
    q.reset();
    expect(q.pendingCount()).toBe(0);
    write.mockImplementation(() => Promise.resolve());
    await q.retry();
    expect(write).toHaveBeenCalledTimes(3); // только исходные попытки, после reset — ни одной
  });
});
