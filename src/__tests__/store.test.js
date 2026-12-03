// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: false }));
const { useAppStore } = await import('../store/useAppStore');
const { GUEST_KEYS } = await import('../lib/localStore');

const guest = { id: 'guest-1', email: 'guest@winfinity.app', isDemo: true };

describe('хранилище в гостевом режиме', () => {
  beforeEach(async () => {
    localStorage.clear();
    await useAppStore.getState().load(null);
  });

  it('сохраняет задачи в localStorage и загружает их обратно', async () => {
    await useAppStore.getState().load(guest);
    useAppStore.getState().setItems('tasks', [{ id: 't1', title: 'Отжимания' }]);

    const saved = JSON.parse(localStorage.getItem(GUEST_KEYS.items));
    expect(saved).toEqual([{ id: 't1', title: 'Отжимания', type: 'task' }]);

    // «Перезагрузка страницы»: выходим и снова входим гостем.
    await useAppStore.getState().load(null);
    await useAppStore.getState().load(guest);
    expect(useAppStore.getState().tasks).toMatchObject([{ id: 't1', title: 'Отжимания', type: 'task' }]);
  });

  it('старые планы загружаются как обычные задачи', async () => {
    localStorage.setItem(GUEST_KEYS.items, JSON.stringify([
      { id: 'p1', title: 'Купить синтезатор', type: 'plan' },
      { id: 'g1', title: 'Выпустить альбом', type: 'goal' },
    ]));
    await useAppStore.getState().load(guest);
    const { tasks, goals } = useAppStore.getState();
    expect(tasks).toMatchObject([{ id: 'p1', title: 'Купить синтезатор', type: 'task' }]);
    expect(goals.map((g) => g.id)).toEqual(['g1']);
  });

  it('опыт не уходит ниже нуля и сохраняется', async () => {
    await useAppStore.getState().load(guest);
    useAppStore.getState().addXP(30);
    useAppStore.getState().addXP(-50);
    expect(useAppStore.getState().totalXP).toBe(0);
    useAppStore.getState().addXP(15);
    expect(JSON.parse(localStorage.getItem(GUEST_KEYS.profile)).total_xp).toBe(15);
  });

  it('updateAllItems меняет элемент в любой коллекции', async () => {
    await useAppStore.getState().load(guest);
    useAppStore.getState().setItems('goals', [{ id: 'g1', folder: 'f1' }]);
    useAppStore.getState().updateAllItems((i) => (i.id === 'g1' ? { ...i, folder: null } : i));
    expect(useAppStore.getState().goals[0].folder).toBeNull();
  });
});

describe('ошибки синхронизации', () => {
  it('упавшая запись в базу показывается пользователю', async () => {
    await useAppStore.getState().runSync(() => Promise.reject(new Error('нет сети')));
    expect(useAppStore.getState().syncError).toBe('нет сети');
    useAppStore.getState().clearSyncError();
    expect(useAppStore.getState().syncError).toBeNull();
  });
});
