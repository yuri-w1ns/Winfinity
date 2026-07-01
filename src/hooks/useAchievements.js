import { useState, useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { ACHIEVEMENTS } from '../data/achievementsList';

export function useAchievements(userStats) {
    const [unlockedAchievements, setUnlockedAchievements] = useLocalStorage('unlockedAchievements', []);
    const [newlyUnlocked, setNewlyUnlocked] = useState(null); // Для нотификации

    // Функция проверки достижений
    const checkAchievements = () => {
        if (!userStats) return;

        const newUnlocks = [];

        ACHIEVEMENTS.forEach(achievement => {
            // Если достижение еще не получено И условие выполнено
            if (!unlockedAchievements.includes(achievement.id) && achievement.condition(userStats)) {
                newUnlocks.push(achievement.id);
            }
        });

        if (newUnlocks.length > 0) {
            setUnlockedAchievements(prev => [...prev, ...newUnlocks]);

            // Находим объект достижения для показа уведомления (берем последнее из полученных)
            const lastUnlockedId = newUnlocks[newUnlocks.length - 1];
            const achievementObj = ACHIEVEMENTS.find(a => a.id === lastUnlockedId);
            setNewlyUnlocked(achievementObj);

            // Таймер для скрытия уведомления через 3 секунды (можно вынести в компонент Toast)
            setTimeout(() => setNewlyUnlocked(null), 5000);
        }
    };

    // Автоматическая проверка при изменении статов
    // Используем примитивные значения вместо объекта (объект пересоздаётся каждый рендер)
    useEffect(() => {
        if (!userStats) return;
        checkAchievements();
    }, [
        userStats?.totalCompleted,
        userStats?.level,
        userStats?.completedToday,
        userStats?.weekStreak,
        userStats?.mind?.current
    ]); // eslint-disable-line react-hooks/exhaustive-deps

    return {
        unlockedAchievements,
        newlyUnlocked,
        clearNotification: () => setNewlyUnlocked(null),
        allAchievements: ACHIEVEMENTS
    };
}
