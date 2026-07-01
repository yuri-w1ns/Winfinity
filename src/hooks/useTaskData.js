import { useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { createId } from '../utils/id';

export function useTaskData(setTotalXP) {
    const [tasks, setTasks] = useLocalStorage('winfinity_tasks', [
        {
            id: createId(),
            title: 'Разработать дизайн Winfinity',
            completed: false,
            folder: null,
            subtasks: [],
            icon: '📝',
            order: 1,
            createdAt: new Date().toISOString(),
            completedAt: null
        },
        {
            id: createId(),
            title: 'Встреча с командой',
            completed: true,
            folder: 'work',
            subtasks: [],
            icon: '💼',
            order: 2,
            createdAt: new Date(Date.now() - 86400000).toISOString(),
            completedAt: new Date(Date.now() - 43200000).toISOString()
        },
        {
            id: createId(),
            title: 'Изучить React hooks',
            completed: false,
            folder: null,
            subtasks: [],
            icon: '📚',
            order: 3,
            createdAt: new Date().toISOString(),
            completedAt: null
        }
    ]);

    const [goals, setGoals] = useLocalStorage('winfinity_goals', []);
    const [plans, setPlans] = useLocalStorage('winfinity_plans', []);

    // Toggle задачи в MainContent с начислением XP и статов
    const handleToggleTask = useCallback((taskId, taskType) => {
        const updateItem = (items, setter) => {
            const updatedItems = items.map(item => {
                if (item.id !== taskId) return item;

                const newCompletedState = !item.completed;

                // Начисляем XP и статы при выполнении
                if (newCompletedState && !item.completed) {
                    // Начисляем XP
                    const xpGain = item.xpReward || 10;
                    if (setTotalXP) {
                        setTotalXP(prev => prev + xpGain);
                    }
                }

                return {
                    ...item,
                    completed: newCompletedState,
                    completedAt: newCompletedState ? new Date().toISOString() : null
                };
            });

            setter(updatedItems);
        };

        // Обновляем соответствующий массив
        if (taskType === 'goals') {
            updateItem(goals, setGoals);
        } else if (taskType === 'plans') {
            updateItem(plans, setPlans);
        } else {
            updateItem(tasks, setTasks);
        }
    }, [goals, plans, tasks, setGoals, setPlans, setTasks, setTotalXP]);

    const handleRemoveFromFolder = useCallback((taskId) => {
        setTasks(prevTasks =>
            prevTasks.map(task =>
                task.id === taskId ? { ...task, folder: null } : task
            )
        );
        setGoals(prevGoals =>
            prevGoals.map(goal =>
                goal.id === taskId ? { ...goal, folder: null } : goal
            )
        );
        setPlans(prevPlans =>
            prevPlans.map(plan =>
                plan.id === taskId ? { ...plan, folder: null } : plan
            )
        );
    }, [setTasks, setGoals, setPlans]);

    // Toggle задачи в папке с добавлением completedAt и начислением XP
    const handleToggleTaskInFolder = useCallback((taskId) => {
        const updateItem = (item) => {
            if (item.id !== taskId) return item;
            const newCompletedState = !item.completed;

            // Начисляем XP при выполнении
            if (newCompletedState && !item.completed) {
                const xpGain = item.type === 'goal' ? 30 : 10; // Цели дают больше XP
                if (setTotalXP) {
                    setTotalXP(prev => prev + xpGain);
                }
            }

            return {
                ...item,
                completed: newCompletedState,
                completedAt: newCompletedState ? new Date().toISOString() : null
            };
        };

        setTasks(prevTasks => prevTasks.map(updateItem));
        setGoals(prevGoals => prevGoals.map(updateItem));
        setPlans(prevPlans => prevPlans.map(updateItem));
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
        handleRemoveFromFolder
    };
}
