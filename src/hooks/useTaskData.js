import { useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, ITEM_TYPES } from '../store/useAppStore';
import { toggleCompletion, updateSubtasks } from '../lib/itemLogic';
import { completionForItem, isDone, habitSubtasksOn, allSubtasksDone } from '../lib/completions';
import { isHabit, localDay } from '../lib/gameRules';
import { createId } from '../utils/id';

// Задачи, цели и планы + действия над ними.
// Данные и сохранение живут в useAppStore, здесь — только бизнес-действия.
export function useTaskData() {
    const { tasks, goals, plans, setItems, updateAllItems, addCompletion, removeCompletion } = useAppStore(
        useShallow((s) => ({
            tasks: s.tasks,
            goals: s.goals,
            plans: s.plans,
            setItems: s.setItems,
            updateAllItems: s.updateAllItems,
            addCompletion: s.addCompletion,
            removeCompletion: s.removeCompletion,
        }))
    );

    const setTasks = useCallback((v) => setItems('tasks', v), [setItems]);
    const setGoals = useCallback((v) => setItems('goals', v), [setItems]);
    const setPlans = useCallback((v) => setItems('plans', v), [setItems]);

    // Правка привычки (обычно её подзадач). «Выполнено» у привычки живёт в журнале
    // по дням, поэтому: подзадачи берём сегодняшние, а когда отмечены все —
    // отмечаем привычку на сегодня (сняли одну — снимаем отметку).
    const changeHabit = useCallback((key, current, change) => {
        const today = localDay();
        const fresh = habitSubtasksOn(current, today);
        const { item } = change(fresh);
        const saved = {
            ...item,
            completed: current.completed,
            completedAt: current.completedAt,
            subtasks: (item.subtasks || []).map((s) => ({ ...s, day: s.completed ? today : null })),
        };
        setItems(key, (prev) => prev.map((i) => (i.id === current.id ? saved : i)));

        const before = allSubtasksDone(fresh);
        const after = allSubtasksDone(saved);
        if (before === after) return;
        const doneToday = useAppStore.getState().completions
            .find((c) => isDone(c) && c.itemId === current.id && c.day === today);
        if (after && !doneToday) addCompletion(completionForItem(saved));
        else if (!after && doneToday) removeCompletion(doneToday.id);
    }, [setItems, addCompletion, removeCompletion]);

    // Найти элемент по id в любой из трёх коллекций и заменить его результатом change(item).
    // Если элемент стал выполненным — пишем строку в журнал (она же даёт опыт),
    // если перестал — убираем последнюю запись о нём (опыт возвращается).
    const changeItem = useCallback((itemId, change) => {
        const state = useAppStore.getState();
        for (const key of Object.keys(ITEM_TYPES)) {
            const current = state[key].find((i) => i.id === itemId);
            if (!current) continue;
            if (isHabit(current)) {
                changeHabit(key, current, change);
                return;
            }
            const { item } = change(current);
            setItems(key, (prev) => prev.map((i) => (i.id === itemId ? item : i)));

            if (item.completed && !current.completed) {
                addCompletion(completionForItem(item));
            } else if (!item.completed && current.completed) {
                const last = state.completions.filter((c) => isDone(c) && c.itemId === itemId).at(-1);
                if (last) removeCompletion(last.id);
            }
            return;
        }
    }, [setItems, addCompletion, removeCompletion, changeHabit]);

    // Привычка: отметка живёт только в журнале, на сегодняшний день.
    const toggleHabitToday = useCallback((item) => {
        const today = localDay();
        const done = useAppStore.getState().completions
            .find((c) => isDone(c) && c.itemId === item.id && c.day === today);
        if (done) removeCompletion(done.id);
        else addCompletion(completionForItem(item));
    }, [addCompletion, removeCompletion]);

    // Одна функция вместо трёх почти одинаковых копий (список, папка, MainContent).
    const handleToggleTask = useCallback((itemId) => {
        const state = useAppStore.getState();
        const item = Object.keys(ITEM_TYPES)
            .flatMap((key) => state[key])
            .find((i) => i.id === itemId);
        if (!item) return;
        if (isHabit(item)) toggleHabitToday(item);
        else changeItem(itemId, (it) => toggleCompletion(it));
    }, [changeItem, toggleHabitToday]);

    const handleRemoveFromFolder = useCallback((itemId) => {
        updateAllItems((item) => (item.id === itemId ? { ...item, folder: null } : item));
    }, [updateAllItems]);

    const applyToSubtasks = useCallback(
        (itemId, updateSubs) => changeItem(itemId, (item) => updateSubtasks(item, updateSubs)),
        [changeItem]
    );

    const handleAddSubtask = useCallback((itemId, title) => {
        if (!title || !title.trim()) return;
        const sub = { id: createId(), title: title.trim(), completed: false };
        applyToSubtasks(itemId, (subs) => [...subs, sub]);
    }, [applyToSubtasks]);

    const handleToggleSubtask = useCallback((itemId, subId) => {
        applyToSubtasks(itemId, (subs) =>
            subs.map((s) => (s.id === subId ? { ...s, completed: !s.completed } : s))
        );
    }, [applyToSubtasks]);

    const handleEditSubtask = useCallback((itemId, subId, title) => {
        if (!title || !title.trim()) return;
        applyToSubtasks(itemId, (subs) =>
            subs.map((s) => (s.id === subId ? { ...s, title: title.trim() } : s))
        );
    }, [applyToSubtasks]);

    const handleDeleteSubtask = useCallback((itemId, subId) => {
        applyToSubtasks(itemId, (subs) => subs.filter((s) => s.id !== subId));
    }, [applyToSubtasks]);

    return {
        tasks,
        setTasks,
        goals,
        setGoals,
        plans,
        setPlans,
        handleToggleTask,
        handleToggleTaskInFolder: handleToggleTask,
        handleRemoveFromFolder,
        handleAddSubtask,
        handleToggleSubtask,
        handleEditSubtask,
        handleDeleteSubtask,
    };
}
