// @vitest-environment jsdom
// P0-5: упавшая запись в базу не теряется — «Повторить» отправляет текущее состояние.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls = [];
let failNext = 0;
const table = (name) => ({
  upsert: async (rows) => {
    calls.push({ name, op: 'upsert', rows });
    if (failNext > 0) { failNext -= 1; return { error: { message: 'сеть упала' } }; }
    return { error: null };
  },
  delete: () => ({
    in: async (col, ids) => {
      calls.push({ name, op: 'delete', ids });
      if (failNext > 0) { failNext -= 1; return { error: { message: 'сеть упала' } }; }
      return { error: null };
    },
  }),
});
vi.mock('../lib/supabaseClient', () => ({ supabase: { from: (name) => table(name) }, isSupabaseConfigured: true }));
const { useAppStore, hasPendingRetries } = await import('../store/useAppStore');

const user = { id: 'u1', email: 'a@b.c' };

describe('повтор синхронизации', () => {
  beforeEach(() => {
    calls.length = 0;
    failNext = 0;
    // Загрузку из базы пропускаем: сразу «вошедший» пользователь в облаке.
    useAppStore.setState({ user, isLocal: false, loading: false, tasks: [], goals: [], folders: [], syncError: null });
  });

  it('после ошибки «Повторить» отправляет актуальную версию строки', async () => {
    failNext = 1;
    useAppStore.getState().setItems('tasks', [{ id: 't1', title: 'Старое' }]);
    await useAppStore.getState().waitForSync();
    expect(useAppStore.getState().syncError).toMatch(/сеть упала/);
    expect(hasPendingRetries()).toBe(true);

    // Пока ошибка висит, человек переименовал задачу — тоже упало бы, но сеть вернулась.
    useAppStore.setState({ tasks: [{ id: 't1', title: 'Новое' }] });
    calls.length = 0;
    await useAppStore.getState().retrySync();

    expect(useAppStore.getState().syncError).toBeNull();
    expect(hasPendingRetries()).toBe(false);
    const upsert = calls.find((c) => c.op === 'upsert');
    expect(upsert.rows.map((r) => r.title)).toEqual(['Новое']);
  });

  it('удалённая с тех пор строка удаляется, а не воскрешается', async () => {
    useAppStore.setState({ tasks: [{ id: 't2', title: 'X' }] });
    failNext = 1;
    useAppStore.getState().setItems('tasks', [{ id: 't2', title: 'X2' }]);
    await useAppStore.getState().waitForSync();
    useAppStore.setState({ tasks: [] });
    calls.length = 0;
    await useAppStore.getState().retrySync();
    expect(calls).toEqual([{ name: 'items', op: 'delete', ids: ['t2'] }]);
  });

  it('повтор снова упал — изменения остаются в очереди', async () => {
    failNext = 1;
    useAppStore.getState().setFolders([{ id: 'f1', name: 'Работа' }]);
    await useAppStore.getState().waitForSync();
    failNext = 1;
    await useAppStore.getState().retrySync();
    expect(useAppStore.getState().syncError).toMatch(/сеть упала/);
    expect(hasPendingRetries()).toBe(true);
    await useAppStore.getState().retrySync();
    expect(hasPendingRetries()).toBe(false);
  });
});
