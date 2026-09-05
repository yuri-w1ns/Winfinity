import { useState } from 'react';
import {
  IconHealth,
  IconStrength,
  IconMind,
  IconSuccess,
  IconHome,
  IconCalendar,
  IconIdeas,
  IconAchievements,
  IconSettings
} from './Icons';

const getInitials = (name) => {
  if (!name || typeof name !== 'string') return 'W';
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed[0].toUpperCase() : 'W';
};

const Sidebar = ({ userStats, userAvatar, activeView, onViewChange }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  // RPG статы персонажа - берём из userStats (динамически)
  const characterStats = {
    health: {
      current: userStats.health?.current || 0,
      max: userStats.health?.max || 100,
      label: 'Здоровье',
      icon: <IconHealth className="w-4 h-4" />,
      color: 'from-red-400 to-red-600'
    },
    strength: {
      current: userStats.strength?.current || 0,
      max: userStats.strength?.max || 100,
      label: 'Сила',
      icon: <IconStrength className="w-4 h-4" />,
      color: 'from-orange-400 to-orange-600'
    },
    mind: {
      current: userStats.mind?.current || 0,
      max: userStats.mind?.max || 100,
      label: 'Разум',
      icon: <IconMind className="w-4 h-4" />,
      color: 'from-purple-400 to-purple-600'
    },
    success: {
      current: userStats.success?.current || 0,
      max: userStats.success?.max || 100,
      label: 'Успех',
      icon: <IconSuccess className="w-4 h-4" />,
      color: 'from-yellow-400 to-yellow-600'
    },
  };


  const NavButton = ({ active, onClick, title, children }) => (
    <button
      className={`
        w-11 h-11 rounded-xl flex items-center justify-center
        transition-all duration-200
        border border-gray-400/30
        hover:bg-white/30 hover:border-gray-400/50 hover:scale-105
        active:scale-95
        ${active ? 'bg-white/40 border-gray-400/50' : 'bg-white/10'}
      `}
      onClick={onClick}
      title={title}
    >
      {children}
    </button>
  );

  return (
    <div
      className={`
        hidden md:flex relative border-r border-gray-300/30 flex-col
        transition-all duration-300 ease-in-out mac-window flex-shrink-0
        ${isExpanded ? 'w-64 p-4' : 'w-20 p-3'}
      `}
    >
      {/* Arrow Toggle Button */}
      <button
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
        <div className="flex flex-col flex-1 overflow-hidden">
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
              <span className="leading-none text-[10px]">LVL</span>
              <span className="leading-none text-sm font-extrabold">{userStats.level || 1}</span>
            </div>

            <h3 className="text-lg font-semibold text-gray-700 mt-2">{userStats.name}</h3>
            <span className="text-xs text-gray-500">{userStats.title}</span>
          </div>

          {/* Character Stats */}
          <div className="mb-4">
            <h4 className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider text-center">
              ⚔️ Характеристики
            </h4>

            <div className="space-y-3">
              {Object.entries(characterStats).map(([key, stat]) => (
                <div key={key}>
                  <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                    <span className="flex items-center gap-1.5">
                      <span className="text-sm">{stat.icon}</span>
                      <span className="font-medium">{stat.label}</span>
                    </span>
                    <span className="font-bold text-gray-700">
                      {stat.current}/{stat.max}
                    </span>
                  </div>
                  <div className="h-2.5 bg-gray-200/50 rounded-full overflow-hidden shadow-inner">
                    <div
                      className={`h-full bg-gradient-to-r ${stat.color} rounded-full transition-all duration-700`}
                      style={{ width: `${(stat.current / stat.max) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-gray-300/30 my-3"></div>

          {/* Progress Stats */}
          <div className="mb-4">
            <h4 className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider text-center">
              📊 Прогресс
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
                  <span className="font-medium">{Math.floor(userStats.weekStreak)} дней</span>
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

          {/* Spacer */}
          <div className="flex-1"></div>

          {/* Bottom Navigation - Expanded */}
          <div className="flex justify-center gap-3 pt-4 border-t border-gray-300/30">
            <NavButton active={activeView === 'tasks'} onClick={() => onViewChange('tasks')} title="Главная">
              <IconHome className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'calendar'} onClick={() => onViewChange('calendar')} title="Календарь">
              <IconCalendar className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'ideas'} onClick={() => onViewChange('ideas')} title="Идеи">
              <IconIdeas className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'achievements'} onClick={() => onViewChange('achievements')} title="Достижения">
              <IconAchievements className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'settings'} onClick={() => onViewChange('settings')} title="Настройки">
              <IconSettings className="w-5 h-5 text-gray-600" />
            </NavButton>
          </div>
        </div>
      )}

      {/* ===== COLLAPSED STATE ===== */}
      {!isExpanded && (
        <div className="flex flex-col items-center flex-1">
          {/* Mini Avatar */}
          <div className="flex flex-col items-center mt-10 mb-4">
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
          <div className="flex flex-col items-center gap-2 pt-4 border-t border-gray-300/30">
            <NavButton active={activeView === 'tasks'} onClick={() => onViewChange('tasks')} title="Главная">
              <IconHome className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'calendar'} onClick={() => onViewChange('calendar')} title="Календарь">
              <IconCalendar className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'ideas'} onClick={() => onViewChange('ideas')} title="Идеи">
              <IconIdeas className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'achievements'} onClick={() => onViewChange('achievements')} title="Достижения">
              <IconAchievements className="w-5 h-5 text-gray-600" />
            </NavButton>

            <NavButton active={activeView === 'settings'} onClick={() => onViewChange('settings')} title="Настройки">
              <IconSettings className="w-5 h-5 text-gray-600" />
            </NavButton>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        .animate-fade-in {
          animation: fade-in 0.3s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default Sidebar;
