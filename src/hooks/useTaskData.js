import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthProvider';
import { itemToRow, rowToItem, syncCollection } from '../lib/dbSync';
import { createId } from '../utils/id';
import { readJSON, writeJSON, GUEST_KEYS } from '../lib/localStore';

export function useTaskData(setTotalXP) {
    const { user } = useAuth();
    // Гость (или нет Supabase) — данные живут только в localStorage этого браузера.
    const isLocal = !supabase || Boolean(user?.isDemo);

    const [tasks, setTasksState] = useState([]);
    const [goals, setGoalsState] = useState([]);
    const [plans, setPlansState] = useState([]);

    // Refs всегда держат актуальное состояние — чтобы сеттеры могли
    // синхронно взять «прошлое» значение для вычисления разницы (diff),
    // не полагаясь на асинхронный setState.
    const tasksRef = useRef(tasks);
    const goalsRef = useRef(goals);
    const plansRef = useRef(plans);
    tasksRef.current = tasks;
    goalsRef.current = goals;
    plansRef.current = plans;

    // Загрузка элементов из базы при входе пользователя.
    useEffect(() => {
        if (!user) {
            setTasksState([]);
            setGoalsState([]);
            setPlansState([]);
            return;
        }
        const applyItems = (items) => {
            setTasksState(items.filter((i) => i.type === 'task'));
            setGoalsState(items.filter((i) => i.type === 'goal'));
            setPlansState(items.filter((i) => i.type === 'plan'));
        };
        if (isLocal) {
            const saved = readJSON(GUEST_KEYS.items, []);
            applyItems(Array.isArray(saved) ? saved : []);
            return;
        }
        let cancelled = false;
        (async () => {
            const { data, error } = await supabase
                .from('items')
                .select('*')
                .order('sort_order', { ascending: true });
            if (error) {
                console.error('Ошибка загрузки задач:', error.message);
                return;
            }
            if (cancelled) return;
            applyItems((data || []).map(rowToItem));
        })();
        return () => {
            cancelled = true;
        };
    }, [user, isLocal]);

    // Сохраняет разницу в таблицу items, помечая элементы нужным type.
    const persistItems = useCallback(
        (type, prev, next) => {
            if (!user) return;
            if (isLocal) {
                // Рефы уже содержат новое значение (сеттер обновляет их до вызова).
                const all = [
                    ...tasksRef.current.map((i) => ({ ...i, type: 'task' })),
                    ...goalsRef.current.map((i) => ({ ...i, type: 'goal' })),
                    ...plansRef.current.map((i) => ({ ...i, type: 'plan' })),
                ];
                writeJSON(GUEST_KEYS.items, all);
                return;
            }
            syncCollection('items', prev, next, (it) => itemToRow(it, user.id, type));
        },
        [user, isLocal]
    );

    // Сеттеры-обёртки: обновляют локальное состояние И сохраняют в базу.
    // Совместимы со старым API (принимают значение или функцию-апдейтер).
    const setTasks = useCallback((valueOrFn) => {
        const prev = tasksRef.current;
        const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
        tasksRef.current = next;
        setTasksState(next);
        persistItems('task', prev, next);
    }, [persistItems]);

    const setGoals = useCallback((valueOrFn) => {
        const prev = goalsRef.current;
        const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
        goalsRef.current = next;
        setGoalsState(next);
        persistItems('goal', prev, next);
    }, [persistItems]);

    const setPlans = useCallback((valueOrFn) => {
        const prev = plansRef.current;
        const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
        plansRef.current = next;
        setPlansState(next);
        persistItems('plan', prev, next);
    }, [persistItems]);

    // Toggle задачи с начислением XP (логика не изменилась — работает поверх новых сеттеров).
    const handleToggleTask = useCallback((taskId, taskType) => {
        const updateItem = (items, setter) => {
            const updatedItems = items.map((item) => {
                if (item.id !== taskId) return item;
                const newCompletedState = !item.completed;
                // Симметрично: выполнил -> +XP, отменил -> -XP (не ниже нуля).
                const xpDelta = item.xpReward || 10;
                if (setTotalXP) {
                    setTotalXP((prev) => Math.max(0, newCompletedState ? prev + xpDelta : prev - xpDelta));
                }
                const newSubtasks = (item.subtasks || []).map((s) => ({
                    ...s,
                    completed: newCompletedState,
                }));
                return {
                    ...item,
                    completed: newCompletedState,
                    completedAt: newCompletedState ? new Date().toISOString() : null,
                    subtasks: newSubtasks,
                };
            });
            setter(updatedItems);
        };

        if (taskType === 'goals') updateItem(goalsRef.current, setGoals);
        else if (taskType === 'plans') updateItem(plansRef.current, setPlans);
        else updateItem(tasksRef.current, setTasks);
    }, [setGoals, setPlans, setTasks, setTotalXP]);

    const handleRemoveFromFolder = useCallback((taskId) => {
        const clearFolder = (item) => (item.id === taskId ? { ...item, folder: null } : item);
        setTasks((prev) => prev.map(clearFolder));
        setGoals((prev) => prev.map(clearFolder));
        setPlans((prev) => prev.map(clearFolder));
    }, [setTasks, setGoals, setPlans]);

    // Toggle задачи внутри папки с начислением XP.
    const handleToggleTaskInFolder = useCallback((taskId) => {
        const updateItem = (item) => {
            if (item.id !== taskId) return item;
            const newCompletedState = !item.completed;
            // Та же сумма, что и в handleToggleTask, и симметрично (+/-).
            const xpDelta = item.xpReward || 10;
            if (setTotalXP) {
                setTotalXP((prev) => Math.max(0, newCompletedState ? prev + xpDelta : prev - xpDelta));
            }
            const newSubtasks = (item.subtasks || []).map((s) => ({
                ...s,
                completed: newCompletedState,
            }));
            return {
                ...item,
                completed: newCompletedState,
                completedAt: newCompletedState ? new Date().toISOString() : null,
                subtasks: newSubtasks,
            };
        };
        setTasks((prev) => prev.map(updateItem));
        setGoals((prev) => prev.map(updateItem));
        setPlans((prev) => prev.map(updateItem));
    }, [setTasks, setGoals, setPlans, setTotalXP]);

    // --- Подзадачи ---
    // Обновляет подзадачи элемента и авто-пересчитывает его завершённость:
    // задача с подзадачами считается выполненной, когда отмечены ВСЕ подзадачи.
    // XP начисляется/списывается при смене состояния завершения (симметрично).
    const applyToSubtasks = useCallback((itemId, updateSubs) => {
        const update = (item) => {
            if (item.id !== itemId) return item;
            const newSubtasks = updateSubs(item.subtasks || []);
            const hasSubs = newSubtasks.length > 0;
            const wasCompleted = item.completed;
            // Если подзадач нет — завершённость не трогаем (ручной режим).
            const nowCompleted = hasSubs ? newSubtasks.every((s) => s.completed) : wasCompleted;

            if (nowCompleted !== wasCompleted && setTotalXP) {
                const xpDelta = item.xpReward || 10;
                setTotalXP((prev) => Math.max(0, nowCompleted ? prev + xpDelta : prev - xpDelta));
            }

            return {
                ...item,
                subtasks: newSubtasks,
                completed: nowCompleted,
                completedAt: nowCompleted
                    ? (wasCompleted ? item.completedAt : new Date().toISOString())
                    : null,
            };
        };
        // Элемент лежит в одном из массивов; в остальных map вернёт то же самое
        // (syncCollection не найдёт изменений и не тронет базу).
        setTasks((prev) => prev.map(update));
        setGoals((prev) => prev.map(update));
        setPlans((prev) => prev.map(update));
    }, [setTasks, setGoals, setPlans, setTotalXP]);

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
        handleToggleTaskInFolder,
        handleRemoveFromFolder,
        handleAddSubtask,
        handleToggleSubtask,
        handleEditSubtask,
        handleDeleteSubtask,
    };
}
