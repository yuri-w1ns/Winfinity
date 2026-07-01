import { useState, useMemo } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { calculateLevel, getLevelProgress, calculateStats, getTodayProgress, getTitleForLevel } from '../utils/statsCalculator';

export function useGamification(tasks, goals, plans, totalXP) {

    const userStats = useMemo(() => {
        const stats = calculateStats(tasks, goals, plans);
        const todayProgress = getTodayProgress(tasks, goals, plans);
        const level = calculateLevel(totalXP);
        const levelProgress = getLevelProgress(totalXP);
        const title = getTitleForLevel(level);

        return {
            name: 'Yuri WINS',
            title,
            level,
            xp: totalXP,
            levelProgress,
            completedToday: todayProgress.completed,
            totalToday: todayProgress.total,
            weekStreak: Math.floor((stats.success.current / 100) * 30), // Успех влияет на отображение серии
            totalCompleted: [...tasks, ...goals, ...plans].filter(item => item.completed).length,
            health: stats.health,
            strength: stats.strength,
            mind: stats.mind,
            success: stats.success // Заменили energy на success
        };
    }, [tasks, goals, plans, totalXP]);

    return {
        totalXP,
        userStats
    };
}
