import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store/useAppStore';
import { MOOD_LEVELS, ENERGY_LEVELS, MOOD_NOTE_MAX_LENGTH, moodEmoji } from '../../data/moods';
import { localDay, addDays, parseDay } from '../../lib/gameRules';

const WEEKDAY = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function Scale({ levels, value, onPick, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 sm:gap-1.5">
      {levels.map((l) => (
        <button
          key={l.value}
          type="button"
          role="radio"
          aria-checked={value === l.value}
          title={l.label}
          onClick={() => onPick(l.value)}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl text-xl flex items-center justify-center transition-all active:scale-90 ${
            value === l.value ? 'bg-purple-100 ring-2 ring-purple-400 scale-105' : 'bg-white/70 hover:bg-white grayscale-[40%] hover:grayscale-0'
          }`}
        >
          {l.emoji}
        </button>
      ))}
    </div>
  );
}

// Карточка «Как ты сегодня?»: настроение, энергия и заметка за день + полоска за неделю.
// Опыта не даёт: честная отметка важнее (по ней на этапе аналитики будут видны связи).
export default function MoodCheckIn() {
  const { moods, setMood } = useAppStore(useShallow((s) => ({ moods: s.moods, setMood: s.setMood })));
  const today = localDay();
  const todayMood = moods.find((m) => m.day === today) ?? null;
  const [editing, setEditing] = useState(false);
  // Черновик заметки: пока печатаешь — локально, при уходе из поля — сохраняем.
  const [draft, setDraft] = useState(null);

  const week = useMemo(() => {
    const byDay = new Map(moods.map((m) => [m.day, m]));
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6);
      return { day, mood: byDay.get(day) ?? null };
    });
  }, [moods, today]);

  const save = (patch) => setMood({
    day: today,
    mood: todayMood?.mood ?? 3,
    energy: todayMood?.energy ?? null,
    note: todayMood?.note ?? '',
    ...patch,
  });

  const showForm = !todayMood || editing;

  return (
    <section
      className="mb-5 p-4 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)]"
      style={{ background: 'rgba(255, 255, 255, 0.7)' }}
      aria-label="Настроение"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700">
          {todayMood ? `${moodEmoji(todayMood.mood)} Настроение сегодня` : '💭 Как ты сегодня?'}
        </h3>
        {todayMood && (
          <button type="button" onClick={() => setEditing(!editing)} className="text-xs text-purple-600 hover:text-purple-800 font-medium">
            {editing ? 'Готово' : 'Изменить'}
          </button>
        )}
      </div>

      {showForm && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-500 w-20">Настроение</span>
            <Scale levels={MOOD_LEVELS} value={todayMood?.mood} onPick={(mood) => {
              // Первая отметка за день — сразу открываем энергию и заметку.
              if (!todayMood) setEditing(true);
              save({ mood });
            }} label="Настроение" />
          </div>
          {todayMood && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-gray-500 w-20">Энергия</span>
                <Scale levels={ENERGY_LEVELS} value={todayMood.energy} onPick={(energy) => save({ energy })} label="Энергия" />
              </div>
              <textarea
                value={draft ?? todayMood.note ?? ''}
                onChange={(e) => setDraft(e.target.value.slice(0, MOOD_NOTE_MAX_LENGTH))}
                onBlur={() => {
                  if (draft !== null && draft !== (todayMood.note ?? '')) save({ note: draft });
                  setDraft(null);
                }}
                rows={2}
                placeholder="Что повлияло на день? (необязательно)"
                className="w-full px-3 py-2 rounded-xl bg-white/80 border border-gray-200 text-sm text-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-purple-300"
              />
            </>
          )}
        </div>
      )}

      {/* Неделя */}
      <div className={`flex justify-between gap-1 ${showForm ? 'mt-3 pt-3 border-t border-gray-200/60' : ''}`}>
        {week.map(({ day, mood }) => (
          <div key={day} className="flex-1 flex flex-col items-center" title={mood?.note || undefined}>
            <span className={`text-lg ${mood ? '' : 'opacity-25'}`}>{mood ? moodEmoji(mood.mood) : '·'}</span>
            <span className={`text-[10px] ${day === today ? 'text-purple-600 font-bold' : 'text-gray-400'}`}>
              {WEEKDAY[parseDay(day).getDay()]}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
