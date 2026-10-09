import { useMemo, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import { pickDailyQuests } from '../lib/dailyQuests';
import { completionForQuest, isDone } from '../lib/completions';
import { localDay, QUEST_ALL_BONUS_ID, QUEST_ALL_BONUS_XP } from '../lib/gameRules';

// Квесты дня: какие выданы, какие выполнены, и переключение отметки.
// За все три — бонусная запись в журнал (+25 XP); сняли отметку — бонус уходит.
export function useDailyQuests() {
  const { userId, completions, addCompletion, removeCompletion } = useAppStore(
    useShallow((s) => ({
      userId: s.user?.id,
      completions: s.completions,
      addCompletion: s.addCompletion,
      removeCompletion: s.removeCompletion,
    }))
  );
  const today = localDay();

  const quests = useMemo(
    () => pickDailyQuests({ userId, day: today, completions }),
    // Квесты зависят только от истории ДО сегодня, поэтому пересчёт при
    // сегодняшних отметках выдаст тот же набор.
    [userId, today, completions]
  );

  const todays = completions.filter((c) => isDone(c) && c.day === today && c.questId);
  const doneIds = new Set(todays.map((c) => c.questId));
  const allDone = quests.every((q) => doneIds.has(q.id));
  const bonusEarned = doneIds.has(QUEST_ALL_BONUS_ID);

  const toggleQuest = useCallback((quest) => {
    const state = useAppStore.getState();
    const findToday = (questId) =>
      state.completions.find((c) => isDone(c) && c.day === today && c.questId === questId);

    const existing = findToday(quest.id);
    if (existing) {
      removeCompletion(existing.id);
      const bonus = findToday(QUEST_ALL_BONUS_ID);
      if (bonus) removeCompletion(bonus.id);
      return;
    }

    addCompletion(completionForQuest(quest));
    const othersDone = quests.every((q) => q.id === quest.id || findToday(q.id));
    if (othersDone && !findToday(QUEST_ALL_BONUS_ID)) {
      addCompletion(completionForQuest({
        id: QUEST_ALL_BONUS_ID,
        title: 'Все квесты дня',
        xp: QUEST_ALL_BONUS_XP,
      }));
    }
  }, [quests, today, addCompletion, removeCompletion]);

  return { quests, doneIds, allDone, bonusEarned, toggleQuest };
}
