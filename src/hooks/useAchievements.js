import { useState, useEffect, useRef, useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { ACHIEVEMENTS } from '../data/achievementsList';

// Открытые достижения хранятся в общем хранилище и синхронизируются с базой.
export function useAchievements(userStats) {
    const unlockedAchievements = useAppStore((s) => s.achievements);
    const unlockAchievements = useAppStore((s) => s.unlockAchievements);
    // Пока данные грузятся, список открытых пуст — без этой проверки
    // при каждом входе всплывали бы уведомления о давно полученных наградах.
    const loading = useAppStore((s) => s.loading);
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
        if (!userStats || loading) return;

        const newUnlocks = [];

        ACHIEVEMENTS.forEach(achievement => {
            if (!unlockedAchievements.includes(achievement.id) && achievement.condition(userStats)) {
                newUnlocks.push(achievement.id);
            }
        });

        if (newUnlocks.length > 0) {
            unlockAchievements(newUnlocks);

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
    }, [userStats, loading, unlockedAchievements, unlockAchievements]);

    // Проверка при каждом изменении статов (userStats мемоизирован в useGamification,
    // поэтому эффект срабатывает только когда статы реально поменялись).
    // setState здесь — осознанно: показываем уведомление о новом достижении.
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

