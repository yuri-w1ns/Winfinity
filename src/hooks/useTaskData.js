import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthProvider';
import { itemToRow, rowToItem, syncCollection } from '../lib/dbSync';

export function useTaskData(setTotalXP) {
    const { user } = useAuth();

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
            const items = (data || []).map(rowToItem);
            setTasksState(items.filter((i) => i.type === 'task'));
            setGoalsState(items.filter((i) => i.type === 'goal'));
            setPlansState(items.filter((i) => i.type === 'plan'));
        })();
        return () => {
            cancelled = true;
        };
    }, [user]);

    // Сохраняет разницу в таблицу items, помечая элементы нужным type.
    const persistItems = useCallback(
        (type, prev, next) => {
            if (!user) return;
            syncCollection('items', prev, next, (it) => itemToRow(it, user.id, type));
        },
        [user]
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
                return {
                    ...item,
                    completed: newCompletedState,
                    completedAt: newCompletedState ? new Date().toISOString() : null,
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
            return {
                ...item,
                completed: newCompletedState,
                completedAt: newCompletedState ? new Date().toISOString() : null,
            };
        };
        setTasks((prev) => prev.map(updateItem));
        setGoals((prev) => prev.map(updateItem));
        setPlans((prev) => prev.map(updateItem));
    }, [setTasks, setGoals, setPlans, setTotalXP]);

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
    };
}
