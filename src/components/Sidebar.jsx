import { useState } from 'react';

const Sidebar = ({ userStats, userAvatar, activeView, onViewChange }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  // RPG статы персонажа - берём из userStats (динамически)
  const characterStats = {
    health: {
      current: userStats.health?.current || 0,
      max: userStats.health?.max || 100,
      label: 'Здоровье',
      icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>,
      color: 'from-red-400 to-red-600'
    },
    strength: {
      current: userStats.strength?.current || 0,
      max: userStats.strength?.max || 100,
      label: 'Сила',
      icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>,
      color: 'from-orange-400 to-orange-600'
    },
    mind: {
      current: userStats.mind?.current || 0,
      max: userStats.mind?.max || 100,
      label: 'Разум',
      icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>,
      color: 'from-purple-400 to-purple-600'
    },
    success: {
      current: userStats.success?.current || 0,
      max: userStats.success?.max || 100,
      label: 'Успех',
      icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>,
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
        relative border-r border-gray-300/30 flex flex-col
        transition-all duration-300 ease-in-out mac-window
        ${isExpanded ? 'w-64 p-4' : 'w-20 p-3'}
      `}
    >
      {/* Arrow Toggle Button */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="absolute top-4 right-3 w-8 h-8 flex items-center justify-center hover:bg-white/20 rounded-lg transition-all z-20"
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
                  {userStats.name.split(' ')[0][0]}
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
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </NavButton>

            <NavButton active={activeView === 'calendar'} onClick={() => onViewChange('calendar')} title="Календарь">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </NavButton>

            <NavButton active={activeView === 'ideas'} onClick={() => onViewChange('ideas')} title="Идеи">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </NavButton>

            <NavButton active={activeView === 'achievements'} onClick={() => onViewChange('achievements')} title="Достижения">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g stroke="#4B5563" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 12C8 9 10 7 12 7C14 7 16 9 16 12" />
                  <ellipse cx="12" cy="13.5" rx="8" ry="3.5" />
                  <circle cx="9" cy="13.5" r="0.5" fill="#4B5563" />
                  <circle cx="12" cy="14" r="0.5" fill="#4B5563" />
                  <circle cx="15" cy="13.5" r="0.5" fill="#4B5563" />
                  <path d="M9 16.5L8 18" />
                  <path d="M15 16.5L16 18" />
                </g>
              </svg>
            </NavButton>

            <NavButton active={activeView === 'settings'} onClick={() => onViewChange('settings')} title="Настройки">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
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
                  {userStats.name.split(' ')[0][0]}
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
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </NavButton>

            <NavButton active={activeView === 'calendar'} onClick={() => onViewChange('calendar')} title="Календарь">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </NavButton>

            <NavButton active={activeView === 'ideas'} onClick={() => onViewChange('ideas')} title="Идеи">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </NavButton>

            <NavButton active={activeView === 'achievements'} onClick={() => onViewChange('achievements')} title="Достижения">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g stroke="#4B5563" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 12C8 9 10 7 12 7C14 7 16 9 16 12" />
                  <ellipse cx="12" cy="13.5" rx="8" ry="3.5" />
                  <circle cx="9" cy="13.5" r="0.5" fill="#4B5563" />
                  <circle cx="12" cy="14" r="0.5" fill="#4B5563" />
                  <circle cx="15" cy="13.5" r="0.5" fill="#4B5563" />
                  <path d="M9 16.5L8 18" />
                  <path d="M15 16.5L16 18" />
                </g>
              </svg>
            </NavButton>

            <NavButton active={activeView === 'settings'} onClick={() => onViewChange('settings')} title="Настройки">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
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
