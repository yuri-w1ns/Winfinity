import { useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, ITEM_TYPES } from '../store/useAppStore';
import { toggleCompletion, updateSubtasks } from '../lib/itemLogic';
import { createId } from '../utils/id';

// Задачи, цели и планы + действия над ними.
// Данные и сохранение живут в useAppStore, здесь — только бизнес-действия.
export function useTaskData() {
    const { tasks, goals, plans, setItems, updateAllItems, addXP } = useAppStore(
        useShallow((s) => ({
            tasks: s.tasks,
            goals: s.goals,
            plans: s.plans,
            setItems: s.setItems,
            updateAllItems: s.updateAllItems,
            addXP: s.addXP,
        }))
    );

    const setTasks = useCallback((v) => setItems('tasks', v), [setItems]);
    const setGoals = useCallback((v) => setItems('goals', v), [setItems]);
    const setPlans = useCallback((v) => setItems('plans', v), [setItems]);

    // Найти элемент по id в любой из трёх коллекций и заменить его результатом change(item).
    // change возвращает { item, xpDelta } — опыт начисляем один раз, вне апдейтера.
    const changeItem = useCallback((itemId, change) => {
        const state = useAppStore.getState();
        for (const key of Object.keys(ITEM_TYPES)) {
            const current = state[key].find((i) => i.id === itemId);
            if (!current) continue;
            const { item, xpDelta } = change(current);
            setItems(key, (prev) => prev.map((i) => (i.id === itemId ? item : i)));
            if (xpDelta) addXP(xpDelta);
            return;
        }
    }, [setItems, addXP]);

    // Одна функция вместо трёх почти одинаковых копий (список, папка, MainContent).
    const handleToggleTask = useCallback(
        (itemId) => changeItem(itemId, (item) => toggleCompletion(item)),
        [changeItem]
    );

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
