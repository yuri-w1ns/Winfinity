import { useEffect, useState } from 'react';
import { useDailyQuests } from '../../hooks/useDailyQuests';
import { IconCheck } from '../Icons';
import { QUEST_ALL_BONUS_XP } from '../../lib/gameRules';
import { STAT_LABELS } from '../../data/stats';
import { useLiquidGlass } from '../../hooks/useLiquidGlass';
import { CARD_GLASS } from '../../lib/liquidGlass';

// Свёрнуты или нет — помним между заходами.
const OPEN_KEY = 'winfinity_quests_open';
const readOpen = () => {
  try { return localStorage.getItem(OPEN_KEY) === '1'; } catch { return false; }
};
const saveOpen = (open) => {
  try { localStorage.setItem(OPEN_KEY, open ? '1' : '0'); } catch { /* приватный режим — не страшно */ }
};

// Карточка «Квесты дня»: 3 задания от системы, 2 из них на самую слабую характеристику.
// По умолчанию свёрнута в одну строку, чтобы главная не пугала новичка.
export default function DailyQuests() {
  const { quests, doneIds, allDone, toggleQuest } = useDailyQuests();
  const doneCount = quests.filter((q) => doneIds.has(q.id)).length;
  const [expanded, setExpandedState] = useState(readOpen);
  const setExpanded = (open) => {
    setExpandedState(open);
    saveOpen(open);
  };

  // Все квесты сделаны — карточка секунду празднует и красиво уезжает.
  // Если всё уже было сделано до захода — её просто нет.
  const [phase, setPhase] = useState(allDone ? 'hidden' : 'visible');
  const [prevAllDone, setPrevAllDone] = useState(allDone);
  if (allDone !== prevAllDone) {
    setPrevAllDone(allDone);
    setPhase(allDone ? 'celebrate' : 'visible');
  }
  useEffect(() => {
    if (phase !== 'celebrate' && phase !== 'hiding') return undefined;
    const t = setTimeout(() => setPhase(phase === 'celebrate' ? 'hiding' : 'hidden'), phase === 'celebrate' ? 1800 : 600);
    return () => clearTimeout(t);
  }, [phase]);
  const glassRef = useLiquidGlass(CARD_GLASS);
  if (phase === 'hidden') return null;
  const hiding = phase === 'hiding';

  // Шапка одна и та же в свёрнутом и раскрытом виде: справа счётчик и стрелка,
  // а список выезжает под ней плавно (анимация высоты через grid-template-rows).
  return (
    <div
      className={`grid transition-all duration-500 ease-in-out ${
        hiding ? 'grid-rows-[0fr] opacity-0 -translate-y-2 scale-[0.98] mb-0' : 'grid-rows-[1fr] mb-4'
      }`}
    >
    <div className="min-h-0 overflow-hidden">
    <section
      ref={glassRef}
      data-guide="quests"
      className={`rounded-2xl border ${allDone ? '' : 'liquid-card'} shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors ${
        allDone ? 'bg-green-50/80 border-green-200/70' : 'border-white/80'
      }`}
      style={allDone ? undefined : { background: 'rgb(var(--white) / 0.7)' }}
      aria-label="Квесты дня"
    >
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-left"
      >
        {allDone ? (
          <span className={`w-5 h-5 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0 ${phase === 'celebrate' ? 'animate-levelup-pop' : ''}`}>
            <IconCheck className="w-3 h-3 text-white" />
          </span>
        ) : (
          <span className="text-base leading-none" aria-hidden="true">⚔️</span>
        )}
        <span className={`flex-1 min-w-0 truncate font-medium ${allDone ? 'text-green-800' : 'text-gray-700'}`}>
          {allDone ? 'Квесты дня выполнены' : 'Квесты дня'}
        </span>
        {!allDone && <span className="text-xs font-semibold text-gray-500 tabular-nums">{doneCount}/{quests.length}</span>}
        <span className={`text-xs font-semibold ${allDone ? 'text-green-700' : 'text-brand-600'}`}>
          {allDone ? `+${QUEST_ALL_BONUS_XP} XP бонус` : `бонус +${QUEST_ALL_BONUS_XP} XP`}
        </span>
        <svg
          className={`w-4 h-4 flex-shrink-0 text-gray-400 transition-transform duration-300 ${expanded ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden min-h-0">
      <ul className="space-y-2 px-3 pb-3" inert={expanded ? undefined : true}>
        {quests.map((quest) => {
          const done = doneIds.has(quest.id);
          return (
            <li key={quest.id}>
              <button
                type="button"
                onClick={() => toggleQuest(quest)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-all active:scale-[0.99] ${
                  done ? 'bg-white/40' : 'bg-white/80 hover:bg-white'
                }`}
                aria-pressed={done}
              >
                <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  done ? 'bg-brand-500 border-brand-500' : 'border-gray-300'
                }`}>
                  {done && <IconCheck className="w-3 h-3 text-white" />}
                </span>
                <span className="text-lg flex-shrink-0">{quest.icon}</span>
                <span className={`flex-1 text-sm min-w-0 ${done ? 'text-gray-400 line-through' : 'text-gray-700 font-medium'}`}>
                  {quest.title}
                </span>
                <span className="hidden sm:inline text-[11px] text-gray-500 flex-shrink-0">
                  {STAT_LABELS[quest.statType]} +{quest.statBonus}
                </span>
                <span className="text-[11px] font-bold text-blue-600 flex-shrink-0">{quest.xp} XP</span>
              </button>
            </li>
          );
        })}
      </ul>
        </div>
      </div>
    </section>
    </div>
    </div>
  );
}
