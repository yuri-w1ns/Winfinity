import { useState, useEffect, useMemo, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import { evaluateAchievements, TIERS } from '../lib/achievements';

// Достижения считаются из данных. В хранилище лежат id уже показанных ступеней,
// чтобы тост «получено» всплывал один раз.
export function useAchievements() {
  const { completions, moods, tasks, goals, plans, unlockedIds, unlockAchievements, loading } = useAppStore(
    useShallow((s) => ({
      completions: s.completions,
      moods: s.moods,
      tasks: s.tasks,
      goals: s.goals,
      plans: s.plans,
      unlockedIds: s.achievements,
      unlockAchievements: s.unlockAchievements,
      loading: s.loading,
    }))
  );
  const [newlyUnlocked, setNewlyUnlocked] = useState(null);

  const states = useMemo(
    () => evaluateAchievements({ completions, moods, items: [...tasks, ...goals, ...plans] }),
    [completions, moods, tasks, goals, plans]
  );

  const clearNotification = useCallback(() => setNewlyUnlocked(null), []);

  useEffect(() => {
    // Пока данные грузятся, считать нечего: иначе при каждом входе всплывали бы старые награды.
    if (loading) return;
    const fresh = states.flatMap((s) => s.unlocks.map((u) => ({ ...u, achievement: s })))
      .filter((u) => !unlockedIds.includes(u.id));
    if (!fresh.length) return;

    // Старый формат (до «журнала героя») — id без ступени. Первый раз молча
    // запоминаем всё, что уже заработано, без пачки тостов.
    const firstRun = unlockedIds.length > 0 && !unlockedIds.some((id) => id.includes('.'));
    unlockAchievements(fresh.map((u) => u.id));
    if (firstRun) return;

    const last = fresh[fresh.length - 1];
    const a = last.achievement;
    // setState здесь осознанно: показываем тост о только что полученной ступени.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNewlyUnlocked({
      icon: a.icon,
      title: a.tiers.length > 1 ? `${a.title} · ${TIERS[last.tier].name}` : a.title,
      description: a.fact(last.threshold),
    });
  }, [states, unlockedIds, unlockAchievements, loading]);

  return { achievementStates: states, newlyUnlocked, clearNotification };
}
