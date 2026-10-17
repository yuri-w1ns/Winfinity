// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  legacyEventsToList, legacyNotesToList, legacyAchievementsToList, mergeById,
} from '../lib/legacyLocal';
import { ownStoragePath } from '../lib/imageUpload';

vi.mock('../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: false }));
const { useAppStore } = await import('../store/useAppStore');
const { GUEST_KEYS } = await import('../lib/localStore');

const UUID = '3f1c2b4a-1111-4222-8333-444455556666';

describe('перенос старых данных из браузера', () => {
  it('календарь: месяц с нуля -> нормальная дата, пустые выкидываем, кривой id меняем', () => {
    const list = legacyEventsToList({
      '2026-0-5': [{ id: UUID, text: ' Созвон ', completed: true }, { id: 'x', text: '   ' }],
      '2026-11-31': [{ id: 1712345678901, text: 'Новый год' }],
      'мусор': [{ text: 'нет' }],
    });
    expect(list.map((e) => [e.day, e.text, e.completed])).toEqual([
      ['2026-01-05', 'Созвон', true],
      ['2026-12-31', 'Новый год', false],
    ]);
    expect(list[0].id).toBe(UUID);
    expect(list[1].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(legacyEventsToList(null)).toEqual([]);
    expect(legacyEventsToList([1, 2])).toEqual([]);
  });

  it('заметки и достижения', () => {
    const notes = legacyNotesToList([
      { id: UUID, title: ' Бит ', content: 'тяжёлые басы', createdAt: '2026-10-01T10:00:00.000Z' },
      { id: 'y', title: '', content: 'без заголовка' },
      { id: 'z', title: 'Дата битая', content: 'ок', createdAt: 'вчера' },
    ]);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toEqual({ id: UUID, title: 'Бит', content: 'тяжёлые басы', createdAt: '2026-10-01T10:00:00.000Z' });
    expect(Number.isNaN(new Date(notes[1].createdAt).getTime())).toBe(false);
    expect(legacyAchievementsToList(['a', 'a', 5, 'b'])).toEqual(['a', 'b']);
    expect(mergeById([{ id: 1 }], [{ id: 1 }, { id: 2 }])).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('ownStoragePath узнаёт только свои файлы', () => {
    const url = 'https://x.supabase.co/storage/v1/object/public/avatars/u1/avatar-1.png';
    expect(ownStoragePath(url, 'u1')).toBe('u1/avatar-1.png');
    expect(ownStoragePath(url, 'u2')).toBeNull();
    expect(ownStoragePath('data:image/png;base64,AAA', 'u1')).toBeNull();
    expect(ownStoragePath(null, 'u1')).toBeNull();
  });
});

describe('гость: календарь, идеи, достижения', () => {
  const guest = { id: 'guest-1', email: 'guest@winfinity.app', isDemo: true };
  beforeEach(async () => {
    localStorage.clear();
    await useAppStore.getState().load(null);
  });

  it('старый формат подхватывается при входе, новые изменения сохраняются', async () => {
    localStorage.setItem('winfinity_calendar_events_guest-1', JSON.stringify({ '2026-9-13': [{ id: UUID, text: 'Тренировка' }] }));
    localStorage.setItem('unlockedAchievements', JSON.stringify(['first_task']));
    await useAppStore.getState().load(guest);
    const s = useAppStore.getState();
    // Старое событие стало задачей на этот день.
    expect(s.tasks).toMatchObject([{ id: UUID, dueDate: '2026-10-13', title: 'Тренировка', type: 'task' }]);
    expect(s.achievements).toEqual(['first_task']);

    s.setNotes([{ id: UUID, title: 'Идея', content: 'Текст', createdAt: '2026-10-13T00:00:00.000Z' }]);
    s.unlockAchievements(['first_task', 'level_5']);
    expect(JSON.parse(localStorage.getItem(GUEST_KEYS.notes))).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem(GUEST_KEYS.achievements))).toEqual(['first_task', 'level_5']);

    await useAppStore.getState().load(null);
    await useAppStore.getState().load(guest);
    expect(useAppStore.getState().notes[0].title).toBe('Идея');
    expect(useAppStore.getState().tasks).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem(GUEST_KEYS.events))).toEqual([]);
  });
});
