import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store/useAppStore';
import { MOOD_LEVELS, ENERGY_LEVELS, moodEmoji } from '../../data/moods';
import { localDay } from '../../lib/gameRules';
import MoodModal from './MoodModal';

const labelOf = (levels, value) => levels.find((l) => l.value === value)?.label;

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

// Компактная строка на главной вместо большой карточки: видно отметку
// за сегодня, по клику — то же окно, чтобы поменять настроение в течение дня.
export default function MoodCheckIn() {
  const { todayMood, save } = useTodayMood();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-3 inline-flex items-center gap-2 max-w-full px-3 py-1.5 rounded-full bg-white/70 hover:bg-white border border-white/80 text-sm text-gray-700 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors"
        title={todayMood?.note || 'Отметить настроение'}
      >
        {todayMood ? (
          <>
            <span className="text-base leading-none">{moodEmoji(todayMood.mood)}</span>
            <span className="font-medium truncate">
              {labelOf(MOOD_LEVELS, todayMood.mood)}
              {todayMood.energy && <span className="text-gray-500 font-normal"> · энергия: {labelOf(ENERGY_LEVELS, todayMood.energy).toLowerCase()}</span>}
            </span>
            <span className="text-xs text-purple-600 font-medium">изменить</span>
          </>
        ) : (
          <>
            <span className="text-base leading-none">💭</span>
            <span className="font-medium">Как ты сегодня?</span>
            <span className="text-xs text-purple-600 font-medium">отметить</span>
          </>
        )}
      </button>
      {open && (
        <MoodModal
          initial={todayMood}
          onClose={() => setOpen(false)}
          onSave={(entry) => { save(entry); setOpen(false); }}
        />
      )}
    </>
  );
}
