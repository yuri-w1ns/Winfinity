import { useState } from 'react';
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

// Внизу 5 кнопок: больше на узком экране не помещается без обрезанных подписей.
// Остальные разделы — в шторке «Ещё».
const MAIN_ITEMS = [
  { id: 'tasks', label: 'Задачи', icon: IconHome },
  { id: 'focus', label: 'Фокус', icon: IconTimer },
  { id: 'calendar', label: 'Календарь', icon: IconCalendar },
  { id: 'chat', label: 'Наставник', icon: IconChat },
];

const MORE_ITEMS = [
  { id: 'analytics', label: 'Аналитика', icon: IconChart },
  { id: 'ideas', label: 'Идеи', icon: IconIdeas },
  { id: 'achievements', label: 'Достижения', icon: IconAchievements },
  { id: 'settings', label: 'Настройки', icon: IconSettings },
];

const IconMore = ({ className }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
  </svg>
);

function NavButton({ label, icon, isActive, onClick, ...rest }) {
  const Icon = icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={`flex flex-col items-center justify-center py-1 rounded-2xl transition-colors duration-200 min-w-0 flex-1 ${
        isActive ? 'text-purple-700 font-semibold' : 'text-gray-500'
      }`}
      {...rest}
    >
      <div
        className={`w-10 h-9 rounded-xl flex items-center justify-center transition-colors duration-200 ${
          isActive ? 'bg-purple-600 text-white shadow-md shadow-purple-500/30' : ''
        }`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-[11px] mt-0.5 select-none whitespace-nowrap">{label}</span>
    </button>
  );
}

export default function MobileBottomNav({ activeView, onViewChange }) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreActive = MORE_ITEMS.some((item) => item.id === activeView);

  const go = (id) => {
    setIsMoreOpen(false);
    onViewChange(id);
  };

  return (
    <>
      <nav
        data-guide="nav"
        aria-label="Мобильная навигация"
        className="mobile-nav md:hidden flex items-center justify-around px-1 pt-1.5 bg-white/70 border-t border-white/60 shadow-[0_-4px_24px_rgba(0,0,0,0.07)] relative z-40 flex-shrink-0"
        style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}
      >
        {MAIN_ITEMS.map((item) => (
          <NavButton key={item.id} {...item} isActive={activeView === item.id} onClick={() => go(item.id)} />
        ))}
        <NavButton
          label="Ещё"
          icon={IconMore}
          isActive={moreActive || isMoreOpen}
          onClick={() => setIsMoreOpen((v) => !v)}
          aria-expanded={isMoreOpen}
        />
      </nav>

      {isMoreOpen && (
        <div className="md:hidden fixed inset-0 z-[60] flex items-end bg-black/40 animate-fade-in" onClick={() => setIsMoreOpen(false)}>
          <div
            className="w-full bg-white rounded-t-3xl shadow-2xl px-4 pt-3"
            style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-300" />
            <div className="grid grid-cols-2 gap-2">
              {MORE_ITEMS.map((item) => {
                const ItemIcon = item.icon;
                const { id, label } = item;
                return (
                <button
                  key={id}
                  type="button"
                  onClick={() => go(id)}
                  className={`flex items-center gap-3 px-4 min-h-14 rounded-2xl text-left text-sm font-medium transition-colors ${
                    activeView === id ? 'bg-purple-50 text-purple-700' : 'bg-gray-50 text-gray-700 active:bg-gray-100'
                  }`}
                >
                  <ItemIcon className="w-5 h-5 flex-shrink-0" />
                  {label}
                </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
