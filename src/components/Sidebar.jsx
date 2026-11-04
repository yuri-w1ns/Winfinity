import { useState } from 'react';
import StatBars from './StatBars';
import { getInitials } from '../utils/initials';
import { plural } from '../lib/plural';
import {
  IconHome,
  IconTimer,
  IconChart,
  IconChat,
  IconCalendar,
  IconIdeas,
  IconAchievements,
  IconSettings
} from './Icons';

// Пункты навигации — один список вместо двух скопированных блоков кнопок.
const NAV_ITEMS = [
  { view: 'tasks', title: 'Главная', Icon: IconHome },
  { view: 'focus', title: 'Фокус', Icon: IconTimer },
  { view: 'analytics', title: 'Аналитика', Icon: IconChart },
  { view: 'chat', title: 'ИИ-наставник', Icon: IconChat },
  { view: 'calendar', title: 'Календарь', Icon: IconCalendar },
  { view: 'ideas', title: 'Идеи', Icon: IconIdeas },
  { view: 'achievements', title: 'Достижения', Icon: IconAchievements },
  { view: 'settings', title: 'Настройки', Icon: IconSettings },
];

// Компонент объявлен ВНЕ Sidebar: если объявить его внутри, React на каждый
// рендер видит «новый» компонент и пересоздаёт кнопки с нуля.
const NavButton = ({ active, onClick, title, children }) => (
  <button type="button"
    className={`
      w-11 h-11 rounded-xl flex items-center justify-center
      transition-all duration-200
      border border-gray-400/30
      hover:bg-white/30 hover:border-gray-400/50
      active:scale-95
      ${active ? 'bg-white/40 border-gray-400/50' : 'bg-white/10'}
    `}
    onClick={onClick}
    title={title}
  >
    {children}
  </button>
);

const NavButtons = ({ activeView, onViewChange }) =>
  NAV_ITEMS.map((item) => (
    <NavButton key={item.view} active={activeView === item.view} onClick={() => onViewChange(item.view)} title={item.title}>
      <item.Icon className="w-5 h-5 text-gray-600" />
    </NavButton>
  ));

const Sidebar = ({ userStats, userAvatar, activeView, onViewChange }) => {
  // На планшете (меньше 1024px) сайдбар стартует свёрнутым: иначе задачам остаётся
  // меньше половины экрана.
  const [isExpanded, setIsExpanded] = useState(
    () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 1024px)').matches
  );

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
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Профиль и статы прокручиваются, а меню всегда видно внизу:
              на ноутбуке высотой 900px нижний ряд кнопок раньше обрезался. */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          {/* User Profile */}
          <div className="flex flex-col items-center mb-4 mt-8">
            <div className="w-28 h-28 rounded-full bg-gradient-to-br from-gray-400 to-gray-600 flex items-center justify-center border-4 border-white/40 shadow-lg overflow-hidden">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={userStats.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-4xl font-bold text-white">
                  {getInitials(userStats?.name)}
                </span>
              )}
            </div>

            {/* Level Badge - теперь динамический */}
            <div className="-mt-4 bg-gradient-to-b from-amber-400 to-amber-500 text-white text-xs font-bold w-12 h-12 rounded-full shadow-lg border-2 border-white/60 flex flex-col items-center justify-center z-10">
              <span className="leading-none text-[10px]">УР.</span>
              <span className="leading-none text-sm font-extrabold">{userStats.level || 1}</span>
            </div>

            <h3 className="text-lg font-semibold text-gray-700 mt-2">{userStats.name}</h3>
            <span className="text-xs text-gray-500">{userStats.title}</span>
          </div>

          {/* Character Stats */}
          <div className="mb-4" data-guide="stats">
            <h4 className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider text-center">
              Характеристики
            </h4>

            <StatBars userStats={userStats} />
          </div>

          {/* Divider */}
          <div className="border-t border-gray-300/30 my-3"></div>

          {/* Progress Stats */}
          <div className="mb-4">
            <h4 className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider text-center">
              Прогресс
            </h4>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-1">
                  <span>📈 Сегодня</span>
                  <span className="font-medium">{userStats.completedToday}/{userStats.totalToday}</span>
                </div>
                <div className="h-2 bg-gray-200/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-700"
                    style={{ width: `${userStats.totalToday > 0 ? (userStats.completedToday / userStats.totalToday) * 100 : 0}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-1">
                  <span>🔥 Серия</span>
                  <span className="font-medium">{Math.floor(userStats.weekStreak)} {plural(Math.floor(userStats.weekStreak), 'день', 'дня', 'дней')}</span>
                </div>
                <div className="h-2 bg-gray-200/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-red-500 rounded-full transition-all duration-700"
                    style={{ width: `${Math.min(100, (userStats.weekStreak / 30) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-1">
                  <span>✨ Опыт</span>
                  <span className="font-medium">{userStats.xp || 0} XP</span>
                </div>
                <div className="h-2 bg-gray-200/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-400 to-indigo-600 rounded-full transition-all duration-700"
                    style={{ width: `${userStats.levelProgress || 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          </div>

          {/* Bottom Navigation - Expanded */}
          <div data-guide="nav" className="flex-shrink-0 grid grid-cols-4 gap-2 justify-items-center pt-4 border-t border-gray-300/30">
            <NavButtons activeView={activeView} onViewChange={onViewChange} />
          </div>
        </div>
      )}

      {/* ===== COLLAPSED STATE ===== */}
      {!isExpanded && (
        <div className="flex flex-col items-center flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          {/* Mini Avatar */}
          <div className="flex flex-col items-center mt-10 mb-4" data-guide="stats" data-guide-hint="collapsed">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-400 to-gray-600 flex items-center justify-center border-2 border-white/40 shadow-lg overflow-hidden">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={userStats.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-lg font-bold text-white">
                  {getInitials(userStats?.name)}
                </span>
              )}
            </div>

            {/* Mini Level Badge - динамический */}
            <div className="-mt-2 bg-gradient-to-b from-amber-400 to-amber-500 text-white text-[8px] font-bold w-6 h-6 rounded-full shadow-md border border-white/60 flex items-center justify-center z-10">
              {userStats.level || 1}
            </div>
          </div>

          {/* Spacer */}
          <div className="flex-1"></div>

          {/* Bottom Navigation - Collapsed (Vertical) */}
          <div data-guide="nav" className="flex flex-col items-center gap-2 pt-4 border-t border-gray-300/30">
            <NavButtons activeView={activeView} onViewChange={onViewChange} />
          </div>
        </div>
      )}
    </div>
  );
};

export default Sidebar;
