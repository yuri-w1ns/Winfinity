import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useDailyQuests } from './useDailyQuests';
import { isDone } from '../lib/completions';
import { QUEST_ALL_BONUS_ID } from '../lib/gameRules';
import { streakInfo } from '../lib/streak';
import {
    calculateLevel,
    getLevelProgress,
    calculateStats,
    activeDays,
    getTodayProgress,
    getTitleForLevel
} from '../utils/statsCalculator';

// Всё, что показывает прогресс персонажа: уровень, характеристики, серия, «сегодня».
// Источник — журнал выполнений (completions), а не флаг completed у задач.
export function useGamification(tasks, goals, totalXP, userName) {
    const completions = useAppStore((s) => s.completions);
    const { quests } = useDailyQuests();

    const userStats = useMemo(() => {
        const items = [...tasks, ...goals];
        const stats = calculateStats(completions);
        const todayProgress = getTodayProgress({ items, completions, quests });
        const level = calculateLevel(totalXP);
        const streak = streakInfo(activeDays(completions));

        return {
            name: userName || 'Герой',
            title: getTitleForLevel(level),
            level,
            xp: totalXP,
            levelProgress: getLevelProgress(totalXP),
            completedToday: todayProgress.completed,
            totalToday: todayProgress.total,
            weekStreak: streak.current,
            bestStreak: streak.best,
            freezeAvailable: streak.freezeAvailable,
            streakActiveToday: streak.activeToday,
            // Квест дня — тоже дело (как в аналитике). Не считаем только бонус «все квесты»,
            // это награда, а не отдельное дело.
            totalCompleted: completions.filter((c) => isDone(c) && c.questId !== QUEST_ALL_BONUS_ID).length,
            health: stats.health,
            strength: stats.strength,
            mind: stats.mind,
            success: stats.success
        };
    }, [tasks, goals, completions, quests, totalXP, userName]);

    return {
        totalXP,
        userStats
    };
}
