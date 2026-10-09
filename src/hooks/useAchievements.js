import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { ACHIEVEMENTS } from '../data/achievementsList';

export function useAchievements(userStats, userId) {
    const storageKey = userId ? `winfinity_achievements_${userId}` : 'unlockedAchievements';
    const [unlockedAchievements, setUnlockedAchievements] = useLocalStorage(storageKey, []);
    const [newlyUnlocked, setNewlyUnlocked] = useState(null);
    const timerRef = useRef(null);

    // Очистка таймера при размонтировании
    useEffect(() => {
        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    const clearNotification = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        setNewlyUnlocked(null);
    }, []);

    // Функция проверки достижений
    const checkAchievements = useCallback(() => {
        if (!userStats) return;

        const newUnlocks = [];

        ACHIEVEMENTS.forEach(achievement => {
            if (!unlockedAchievements.includes(achievement.id) && achievement.condition(userStats)) {
                newUnlocks.push(achievement.id);
            }
        });

        if (newUnlocks.length > 0) {
            setUnlockedAchievements(prev => [...prev, ...newUnlocks]);

            // Показываем последнее полученное достижение
            const lastUnlockedId = newUnlocks[newUnlocks.length - 1];
            const achievementObj = ACHIEVEMENTS.find(a => a.id === lastUnlockedId);
            setNewlyUnlocked(achievementObj);

            if (timerRef.current) clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => {
                setNewlyUnlocked(null);
                timerRef.current = null;
            }, 5000);
        }
    }, [userStats, unlockedAchievements, setUnlockedAchievements]);

    // Проверка при каждом изменении статов (userStats мемоизирован в useGamification,
    // поэтому эффект срабатывает только когда статы реально поменялись).
    // setState здесь — осознанно: синхронизируем открытые достижения с localStorage.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        checkAchievements();
    }, [checkAchievements]);

    return {
        unlockedAchievements,
        newlyUnlocked,
        clearNotification,
        allAchievements: ACHIEVEMENTS
    };
}

