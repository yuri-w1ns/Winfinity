import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store/useAppStore';
import { localDay } from '../../lib/gameRules';
import MoodModal from './MoodModal';

// «Ключ откладывания»: если человек нажал «Позже», сегодня окно больше не всплывает.
const promptKey = (userId) => `winfinity_mood_prompt_${userId || 'guest'}`;
const readPromptDay = (userId) => {
  try { return localStorage.getItem(promptKey(userId)); } catch { return null; }
};
const rememberPromptDay = (userId, day) => {
  try { localStorage.setItem(promptKey(userId), day); } catch { /* приватный режим — не страшно */ }
};

function useTodayMood() {
  const { moods, setMood, userId, loading, awayReport, guideBusy } = useAppStore(useShallow((s) => ({
    moods: s.moods, setMood: s.setMood, userId: s.user?.id, loading: s.loading, awayReport: s.awayReport,
    // Гид для новичка ещё идёт (или только что прошёл) — окно настроения не лезет поверх.
    guideBusy: s.onboarded !== true || s.guideShownNow,
  })));
  const today = localDay();
  const todayMood = moods.find((m) => m.day === today) ?? null;
  const save = ({ mood, energy, note }) => setMood({ day: today, mood, energy, note });
  return { today, todayMood, save, userId, loading, awayReport, guideBusy };
}

// Окно раз в день: всплывает при первом заходе, если настроение ещё не отмечено.
// Поменять отметку или посмотреть историю — в «Аналитике».
// Монтируется один раз в AppShell, поэтому работает на любой странице.
export function DailyMoodPrompt() {
  const { today, todayMood, save, userId, loading, awayReport, guideBusy } = useTodayMood();
  // Закрыли в этой вкладке — помним даже без localStorage.
  const [closedDay, setClosedDay] = useState(null);

  // Пока открыт отчёт «пока тебя не было», окно настроения ждёт.
  const shouldShow = !loading && !awayReport && !guideBusy && userId && !todayMood && closedDay !== today && readPromptDay(userId) !== today;
  if (!shouldShow) return null;

  const close = () => {
    rememberPromptDay(userId, today);
    setClosedDay(today);
  };

  return <MoodModal onClose={close} onSave={(entry) => { save(entry); close(); }} />;
}
