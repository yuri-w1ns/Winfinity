// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

// Подставная база: любые запросы на чтение отдают пусто, записи запоминаем.
const writes = [];
vi.mock('../lib/supabaseClient', () => {
  const builder = (table) => {
    const q = {
      select: () => q, order: () => q, eq: () => q, limit: () => q,
      range: () => Promise.resolve({ data: [], error: null }),
      maybeSingle: () => Promise.resolve({ data: { name: 'W1ns', total_xp: 0 }, error: null }),
      then: (resolve) => resolve({ data: [{ achievement_id: 'first_task' }], error: null }),
      upsert: (rows, opts) => { writes.push({ table, rows, opts }); return Promise.resolve({ error: null }); },
      insert: (rows) => { writes.push({ table, rows }); return Promise.resolve({ error: null }); },
      delete: () => ({ in: (col, ids) => { writes.push({ table, deleted: ids }); return Promise.resolve({ error: null }); } }),
    };
    return q;
  };
  return { supabase: { from: builder }, isSupabaseConfigured: true };
});
const { useAppStore, DEFAULT_BACKGROUND, effectiveBackground } = await import('../store/useAppStore');

it('аккаунт: старые данные из браузера один раз уезжают в базу', async () => {
  const user = { id: 'u1', email: 'w1ns@test.dev' };
  localStorage.setItem('winfinity_notes_u1', JSON.stringify([{ id: '3f1c2b4a-1111-4222-8333-444455556666', title: 'Бит', content: 'rage', createdAt: '2026-10-01T00:00:00Z' }]));
  localStorage.setItem('winfinity_calendar_events_u1', JSON.stringify({ '2026-9-13': [{ id: 'old', text: 'Зал' }] }));
  localStorage.setItem('winfinity_achievements_u1', JSON.stringify(['first_task', 'streak_3']));

  await useAppStore.getState().load(user);
  await useAppStore.getState().runSync(() => {}); // дождаться фоновых записей

  const s = useAppStore.getState();
  expect(s.notes.map((n) => n.title)).toEqual(['Бит']);
  expect(s.tasks.map((t) => [t.title, t.dueDate])).toEqual([['Зал', '2026-10-13']]);
  expect(s.achievements).toEqual(['first_task', 'streak_3']);

  const byTable = Object.fromEntries(writes.filter((w) => w.rows).map((w) => [w.table, w]));
  expect(byTable.notes.rows[0]).toMatchObject({ user_id: 'u1', title: 'Бит' });
  // Старое событие уехало в базу задачей с датой.
  expect(byTable.items.rows[0]).toMatchObject({ user_id: 'u1', type: 'task', due_date: '2026-10-13', title: 'Зал' });
  // first_task уже был в базе — отправляем только новое.
  expect(byTable.achievements.rows).toEqual([{ user_id: 'u1', achievement_id: 'streak_3' }]);
  expect(s.syncError).toBeNull();
  expect(localStorage.getItem('winfinity_notes_u1')).toBeNull();
  expect(localStorage.getItem('winfinity_achievements_u1')).toBeNull();
});

describe('правки после входа', () => {
  it('удаление задачи из календаря уходит в базу как delete', async () => {
    writes.length = 0;
    const id = useAppStore.getState().tasks[0].id;
    useAppStore.getState().setItems('tasks', (prev) => prev.filter((t) => t.id !== id));
    await useAppStore.getState().runSync(() => {});
    expect(writes).toEqual([{ table: 'items', deleted: [id] }]);
  });
});

describe('кэш профиля (без мигания дефолтного фона)', () => {
  it('после загрузки профиль кладётся в кэш, а при следующем входе показывается сразу', async () => {
    const user = { id: 'u2', email: 'cache@test.dev' };
    localStorage.setItem('winfinity_profile_cache_u2', JSON.stringify({
      userName: 'Кэш', totalXP: 120, userAvatar: 'https://x.test/a.png', backgroundImage: 'https://x.test/bg.jpg',
    }));
    const loading = useAppStore.getState().load(user);
    // База ещё не ответила, а свой фон и аватар уже на месте.
    expect(useAppStore.getState()).toMatchObject({
      loading: true, userName: 'Кэш', userAvatar: 'https://x.test/a.png', backgroundImage: 'https://x.test/bg.jpg',
    });
    await loading;
    // Ответ базы перезаписывает кэш свежими данными.
    expect(useAppStore.getState().userName).toBe('W1ns');
    expect(JSON.parse(localStorage.getItem('winfinity_profile_cache_u2')).userName).toBe('W1ns');
  });

  it('без кэша во время загрузки фон пустой, а не чужая дефолтная картинка', async () => {
    const loading = useAppStore.getState().load({ id: 'u3', email: 'new@test.dev' });
    expect(useAppStore.getState().backgroundImage).toBeNull();
    await loading;
    // Фон не выбран: '' — значит «по умолчанию для темы».
    expect(useAppStore.getState().backgroundImage).toBe('');
    expect(effectiveBackground('', 'light')).toBe(DEFAULT_BACKGROUND);
  });
});
