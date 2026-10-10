import React from 'react';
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

export default function MobileBottomNav({ activeView, onViewChange }) {
  const navItems = [
    { id: 'tasks', label: 'Задачи', icon: IconHome },
    { id: 'focus', label: 'Фокус', icon: IconTimer },
    { id: 'analytics', label: 'Анализ', icon: IconChart },
    { id: 'chat', label: 'ИИ', icon: IconChat },
    { id: 'calendar', label: 'Календарь', icon: IconCalendar },
    { id: 'ideas', label: 'Идеи', icon: IconIdeas },
    { id: 'achievements', label: 'Награды', icon: IconAchievements },
    { id: 'settings', label: 'Настройки', icon: IconSettings },
  ];

  return (
    <nav
      aria-label="Мобильная навигация"
      className="md:hidden flex items-center justify-around px-1 py-2 bg-white/75 backdrop-blur-2xl border-t border-white/60 shadow-[0_-4px_24px_rgba(0,0,0,0.07)] relative z-40 flex-shrink-0"
      style={{
        paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
      }}
    >
      {navItems.map((item) => {
        const IconComponent = item.icon;
        const isActive = activeView === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onViewChange(item.id)}
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl transition-all duration-200 min-w-0 flex-1 ${
              isActive
                ? 'text-purple-700 font-semibold scale-105'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 ${
                isActive
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-500/30 ring-2 ring-purple-200'
                  : 'hover:bg-black/5'
              }`}
            >
              <IconComponent className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5 select-none max-w-full truncate">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
