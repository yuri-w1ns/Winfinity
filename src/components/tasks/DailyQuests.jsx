import { useState } from 'react';
import { useDailyQuests } from '../../hooks/useDailyQuests';
import { IconCheck } from '../Icons';
import { QUEST_ALL_BONUS_XP } from '../../lib/gameRules';
import { STAT_LABELS } from '../../data/stats';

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

  if (!expanded && !allDone) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        data-guide="quests"
        className="mb-4 w-full flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/70 hover:bg-white border border-white/80 shadow-[0_2px_8px_rgba(0,0,0,0.04)] text-sm text-left transition-colors"
        aria-label="Показать квесты дня"
      >
        <span className="text-base leading-none">⚔️</span>
        <span className="flex-1 min-w-0 truncate font-medium text-gray-700">Квесты дня</span>
        <span className="text-xs font-semibold text-gray-500 tabular-nums">{doneCount}/{quests.length}</span>
        <span className="text-xs font-semibold text-purple-600">бонус +{QUEST_ALL_BONUS_XP} XP</span>
        <span className="text-gray-400" aria-hidden="true">▾</span>
      </button>
    );
  }

  // Все три выполнены — тоже одна строка. По клику можно развернуть и снять отметку.
  if (allDone && !expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        data-guide="quests"
        className="mb-4 w-full flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-green-50/80 hover:bg-green-50 border border-green-200/70 text-sm text-left transition-colors"
        aria-label="Квесты дня выполнены, показать"
      >
        <span className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
          <IconCheck className="w-3 h-3 text-white" />
        </span>
        <span className="flex-1 min-w-0 truncate font-medium text-green-800">Квесты дня выполнены</span>
        <span className="text-xs font-semibold text-green-700">+{QUEST_ALL_BONUS_XP} XP бонус</span>
        <span className="hidden sm:inline text-xs text-green-700/70">показать</span>
      </button>
    );
  }

  return (
    <section
      data-guide="quests"
      className="mb-5 p-4 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)]"
      style={{ background: 'rgba(255, 255, 255, 0.7)' }}
      aria-label="Квесты дня"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700">⚔️ Квесты дня</h3>
        <button type="button" onClick={() => setExpanded(false)} className="ml-auto mr-2 text-xs text-gray-500 hover:text-gray-700">
          свернуть
        </button>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
          allDone ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
        }`}>
          {allDone ? `Все выполнены · +${QUEST_ALL_BONUS_XP} XP` : `${doneCount}/${quests.length} · бонус +${QUEST_ALL_BONUS_XP} XP`}
        </span>
      </div>

      <ul className="space-y-2">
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
                  done ? 'bg-purple-500 border-purple-500' : 'border-gray-300'
                }`}>
                  {done && <IconCheck className="w-3 h-3 text-white" />}
                </span>
                <span className="text-lg flex-shrink-0">{quest.icon}</span>
                <span className={`flex-1 text-sm min-w-0 ${done ? 'text-gray-400 line-through' : 'text-gray-700 font-medium'}`}>
                  {quest.title}
                </span>
                <span className="hidden sm:inline text-[11px] text-gray-400 flex-shrink-0">
                  {STAT_LABELS[quest.statType]} +{quest.statBonus}
                </span>
                <span className="text-[11px] font-bold text-blue-600 flex-shrink-0">{quest.xp} XP</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
