import { useState } from 'react';
import AvatarRing from './AvatarRing';
import StatBars from './StatBars';
import { plural } from '../lib/plural';
import {
  IconHome,
  IconTimer,
  IconChart,
  IconChat,
  IconCalendar,
  IconIdeas,
  IconAchievements,
  IconSettings,
  IconTarget,
  IconFlame,
  IconSparkle,
  IconSnowflake,
  IconFriends,
} from './Icons';
import { useScrollFade } from '../hooks/useScrollFade';
import HoverTip from './ui/HoverTip';
import { calculateLevel } from '../utils/statsCalculator';
import { tierFor, nextTier } from '../lib/streak';

// Пункты навигации — один список вместо двух скопированных блоков кнопок.
const NAV_ITEMS = [
  { view: 'tasks', title: 'Главная', Icon: IconHome },
  { view: 'focus', title: 'Фокус', Icon: IconTimer },
  { view: 'analytics', title: 'Аналитика', Icon: IconChart },
  { view: 'chat', title: 'ИИ-наставник', Icon: IconChat },
  { view: 'calendar', title: 'Календарь', Icon: IconCalendar },
  { view: 'ideas', title: 'Идеи', Icon: IconIdeas },
  { view: 'achievements', title: 'Достижения', Icon: IconAchievements },
  { view: 'friends', title: 'Друзья', Icon: IconFriends },
  { view: 'settings', title: 'Настройки', Icon: IconSettings },
];

// Компонент объявлен ВНЕ Sidebar: если объявить его внутри, React на каждый
// рендер видит «новый» компонент и пересоздаёт кнопки с нуля.
const NavButton = ({ active, onClick, title, hotkey, side, children }) => (
  <HoverTip label={title} hotkey={hotkey} side={side}>
  <button type="button"
    className={`
      w-10 h-10 rounded-xl flex items-center justify-center
      transition-all duration-200
      border border-gray-400/30
      hover:bg-white/30 hover:border-gray-400/50
      active:scale-95
      ${active ? 'bg-white/40 border-gray-400/50' : 'bg-white/10'}
    `}
    onClick={onClick}
    aria-label={title}
    aria-current={active ? 'page' : undefined}
  >
    {children}
  </button>
  </HoverTip>
);

// Подсказка с хоткеем: цифры 1–9 переключают разделы (useHotkeys).
const NavButtons = ({ activeView, onViewChange, side }) =>
  NAV_ITEMS.map((item, i) => (
    <NavButton key={item.view} active={activeView === item.view} onClick={() => onViewChange(item.view)} title={item.title} hotkey={String(i + 1)} side={side}>
      <item.Icon className="w-5 h-5 text-gray-600" />
    </NavButton>
  ));

const Sidebar = ({ userStats, userAvatar, activeView, onViewChange }) => {
  // На планшете (меньше 1024px) сайдбар стартует свёрнутым: иначе задачам остаётся
  // меньше половины экрана.
  const [isExpanded, setIsExpanded] = useState(
    () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 1024px)').matches
  );
  const [scrollRef, hasMore] = useScrollFade(isExpanded);
  const xp = userStats.xp || 0;
  const level = calculateLevel(xp);
  const xpToNext = level ** 2 * 100 - xp;

  // RPG статы персонажа - берём из userStats (динамически)



  return (
    <div
      data-expanded={isExpanded}
      className={`
        peer hidden md:flex relative border-r border-gray-300/30 flex-col
        transition-all duration-300 ease-in-out bg-white/10 overflow-hidden flex-shrink-0
        ${isExpanded ? 'w-64 p-4' : 'w-20 p-3'}
      `}
    >
      {/* Arrow Toggle Button */}
      <button type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className={`absolute top-4 ${isExpanded ? 'right-3' : 'left-1/2 -translate-x-1/2'} w-8 h-8 flex items-center justify-center hover:bg-white/20 rounded-lg transition-all z-20`}
        title={isExpanded ? 'Свернуть' : 'Развернуть'}
        aria-label={isExpanded ? 'Свернуть боковую панель' : 'Развернуть боковую панель'}
        aria-expanded={isExpanded}
      >
        <svg
          className={`w-5 h-5 text-gray-500 transition-transform duration-300 ${isExpanded ? '' : 'rotate-180'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      {/* ===== EXPANDED STATE ===== */}
      {isExpanded && (
        // Ширина содержимого фиксирована (w-64 минус отступы): пока панель
        // расширяется, оно не сжимается в кашу, а проявляется уже готовым.
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden w-56 animate-sidebar-in">
          {/* Профиль и статы прокручиваются, а меню всегда видно внизу:
              на ноутбуке высотой 900px нижний ряд кнопок раньше обрезался.
              Полоса прокрутки скрыта: колёсиком и пальцем листается как обычно. */}
          <div ref={scrollRef} className={`flex-1 min-h-0 overflow-y-auto no-scrollbar ${hasMore ? '[mask-image:linear-gradient(to_bottom,black_calc(100%-28px),transparent)]' : ''}`}>
          <div>
          {/* User Profile */}
          <div className="flex flex-col items-center mb-4 mt-8 [@media(max-height:820px)]:mt-5 [@media(max-height:820px)]:mb-2">
            <AvatarRing xp={userStats.xp || 0} name={userStats.name} avatar={userAvatar} streakTier={tierFor(userStats.bestStreak || 0)} />

            <h3 className="text-lg font-semibold text-gray-700 mt-2">{userStats.name}</h3>
            <span className="text-xs text-gray-500">{userStats.title}</span>
          </div>

          {/* Character Stats */}
          <div className="mb-3" data-guide="stats">
            <h4 className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider text-center">
              Характеристики
            </h4>

            <StatBars userStats={userStats} />
          </div>

          {/* Divider */}
          <div className="border-t border-gray-300/30 my-2"></div>

          {/* Progress Stats */}
          <div className="mb-1">
            <h4 className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider text-center">
              Прогресс
            </h4>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-1">
                  <span className="flex items-center gap-1.5 font-medium"><IconTarget className="w-4 h-4" />Сегодня</span>
                  <span className="font-medium">{userStats.completedToday}/{userStats.totalToday}</span>
                </div>
                <div className="h-2 bg-gray-200/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-700"
                    style={{ width: `${userStats.totalToday > 0 ? (userStats.completedToday / userStats.totalToday) * 100 : 0}%` }}
                  />
                </div>
              </div>

              <StreakRow userStats={userStats} />

              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-1">
                  <span className="flex items-center gap-1.5 font-medium"><IconSparkle className="w-4 h-4" />До ур. {level + 1}</span>
                  <span className="font-medium">ещё {xpToNext} XP</span>
                </div>
                <div className="h-2 bg-gray-200/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all duration-700"
                    style={{ width: `${userStats.levelProgress || 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          </div>
          </div>

          {/* Bottom Navigation - Expanded */}
          <div data-guide="nav" className="flex-shrink-0 grid grid-cols-5 gap-1 justify-items-center pt-4 border-t border-gray-300/30">
            <NavButtons activeView={activeView} onViewChange={onViewChange} />
          </div>
        </div>
      )}

      {/* ===== COLLAPSED STATE ===== */}
      {!isExpanded && (
        <div className="flex flex-col items-center flex-1 min-h-0 overflow-y-auto no-scrollbar animate-sidebar-in">
          {/* Mini Avatar */}
          <div className="flex flex-col items-center mt-10 mb-4" data-guide="stats" data-guide-hint="collapsed">
            <AvatarRing xp={userStats.xp || 0} name={userStats.name} avatar={userAvatar} size="sm" streakTier={tierFor(userStats.bestStreak || 0)} />
          </div>

          {/* Spacer */}
          <div className="flex-1"></div>

          {/* Bottom Navigation - Collapsed (Vertical) */}
          <div data-guide="nav" className="flex flex-col items-center gap-2 pt-4 border-t border-gray-300/30">
            <NavButtons activeView={activeView} onViewChange={onViewChange} side="right" />
          </div>
        </div>
      )}
    </div>
  );
};

export default Sidebar;

// Серия: дни подряд, прогресс до следующей награды и заморозка недели.
function StreakRow({ userStats }) {
  const streak = Math.floor(userStats.weekStreak || 0);
  const goal = nextTier(streak);
  const prevDays = tierFor(streak)?.days || 0;
  const width = goal ? ((streak - prevDays) / (goal.days - prevDays)) * 100 : 100;
  const freeze = userStats.freezeAvailable;
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-600 mb-1">
        <span className="flex items-center gap-1.5 font-medium">
          <IconFlame className="w-4 h-4" />Серия
          <HoverTip label={freeze ? 'Заморозка есть: один пропуск на этой неделе не сожжёт серию' : 'Заморозка этой недели уже потрачена'}>
            <span className={`inline-flex ${freeze ? 'text-sky-500' : 'text-gray-400 opacity-50'}`} aria-label={freeze ? 'Заморозка доступна' : 'Заморозка потрачена'}>
              <IconSnowflake className="w-3.5 h-3.5" />
            </span>
          </HoverTip>
        </span>
        <span className="font-medium">{streak} {plural(streak, 'день', 'дня', 'дней')}</span>
      </div>
      <div className="h-2 bg-gray-200/50 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-amber-400 to-red-500 rounded-full transition-all duration-700"
          style={{ width: `${Math.min(100, width)}%` }}
        />
      </div>
      {goal && (
        <p className="mt-1 text-[11px] text-gray-500">
          {(userStats.bestStreak || 0) < goal.days ? goal.name : `До ${goal.days} дней`}: ещё {goal.days - streak} {plural(goal.days - streak, 'день', 'дня', 'дней')}
        </p>
      )}
    </div>
  );
}
