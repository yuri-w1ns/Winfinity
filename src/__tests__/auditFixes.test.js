// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: false }));
const { useAppStore } = await import('../store/useAppStore');
const { useTaskData } = await import('../hooks/useTaskData');
const { withTodayState, habitSubtasksOn } = await import('../lib/completions');
const { localDay, addDays } = await import('../lib/gameRules');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const guest = { id: 'guest-1', email: 'guest@winfinity.app', isDemo: true };

// Достаём действия хука без библиотек: монтируем крошечный компонент.
const roots = [];
function mountTaskData() {
  const ref = {};
  function Probe() { Object.assign(ref, useTaskData()); return null; }
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  act(() => root.render(createElement(Probe)));
  return ref;
}
afterEach(() => act(() => roots.splice(0).forEach((r) => r.unmount())));

const habit = (subtasks) => ({
  id: 'h1', type: 'task', title: 'Зарядка', completed: false, repeatDays: [0, 1, 2, 3, 4, 5, 6],
  xpReward: 15, statType: 'health', statBonus: 3, subtasks,
});
const doneToday = () => useAppStore.getState().completions.filter((c) => c.itemId === 'h1' && c.day === localDay());

describe('подзадачи у привычки', () => {
  beforeEach(async () => {
    localStorage.clear();
    await useAppStore.getState().load(null);
    await useAppStore.getState().load(guest);
  });

  it('все подзадачи отмечены → привычка выполнена на сегодня; сняли одну → отметка снята', () => {
    useAppStore.getState().setItems('tasks', [habit([{ id: 's1', title: 'Приседания' }, { id: 's2', title: 'Планка' }])]);
    const actions = mountTaskData();

    act(() => actions.handleToggleSubtask('h1', 's1'));
    expect(doneToday()).toHaveLength(0);
    act(() => actions.handleToggleSubtask('h1', 's2'));
    expect(doneToday()).toHaveLength(1);
    act(() => actions.handleToggleSubtask('h1', 's1'));
    expect(doneToday()).toHaveLength(0);
  });

  it('вчерашние галочки подзадач сегодня не считаются', () => {
    const yesterday = addDays(localDay(), -1);
    const item = habit([{ id: 's1', title: 'A', completed: true, day: yesterday }]);
    expect(habitSubtasksOn(item, localDay()).subtasks[0].completed).toBe(false);
    expect(withTodayState(item, []).subtasks[0].completed).toBe(false);
    expect(habitSubtasksOn(item, yesterday).subtasks[0].completed).toBe(true);
  });
});

describe('правка подзадачи обычной задачи', () => {
  it('сохраняет новое название', async () => {
    localStorage.clear();
    await useAppStore.getState().load(null);
    await useAppStore.getState().load(guest);
    useAppStore.getState().setItems('tasks', [{ id: 't1', type: 'task', title: 'Бит', completed: false, subtasks: [{ id: 's1', title: 'Драмы', completed: false }] }]);
    const actions = mountTaskData();
    act(() => actions.handleEditSubtask('t1', 's1', '808 и драмы'));
    expect(useAppStore.getState().tasks[0].subtasks[0].title).toBe('808 и драмы');
  });
});
