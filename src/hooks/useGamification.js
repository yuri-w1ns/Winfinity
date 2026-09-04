import { useMemo } from 'react';
import {
    calculateLevel,
    getLevelProgress,
    calculateStats,
    calculateStreak,
    getTodayProgress,
    getTitleForLevel
} from '../utils/statsCalculator';

export function useGamification(tasks, goals, plans, totalXP, userName) {

    const userStats = useMemo(() => {
        const stats = calculateStats(tasks, goals, plans);
        const todayProgress = getTodayProgress(tasks, goals, plans);
        const level = calculateLevel(totalXP);
        const levelProgress = getLevelProgress(totalXP);
        const title = getTitleForLevel(level);
        const allItems = [...tasks, ...goals, ...plans];
        const weekStreak = calculateStreak(allItems);

        return {
            name: userName || 'Герой',
            title,
            level,
            xp: totalXP,
            levelProgress,
            completedToday: todayProgress.completed,
            totalToday: todayProgress.total,
            weekStreak,
            totalCompleted: allItems.filter(item => item.completed).length,
            health: stats.health,
            strength: stats.strength,
            mind: stats.mind,
            success: stats.success
        };
    }, [tasks, goals, plans, totalXP, userName]);

    return {
        totalXP,
        userStats
    };
}

