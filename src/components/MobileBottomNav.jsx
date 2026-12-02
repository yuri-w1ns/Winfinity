import { useState } from 'react';
import {
  IconHome,
  IconTimer,
  IconChart,
  IconChat,
  IconCalendar,
  IconIdeas,
  IconAchievements,
  IconSettings,
  IconFriends,
} from './Icons';

// Нижняя панель на телефоне: «Задачи» (домой) по центру, активный раздел
// поднимается в круглую кнопку, а под ней в панели «выемка». Круг и выемка
// плавно переезжают к выбранному разделу.
// Остальные разделы — в шторке «Ещё».
const ITEMS = [
  { id: 'focus', label: 'Фокус', icon: IconTimer },
  { id: 'calendar', label: 'Календарь', icon: IconCalendar },
  { id: 'tasks', label: 'Задачи', icon: IconHome },
  { id: 'chat', label: 'Наставник', icon: IconChat },
  { id: 'more', label: 'Ещё' },
];

const MORE_ITEMS = [
  { id: 'analytics', label: 'Аналитика', hint: 'Прогресс и настроение', icon: IconChart, tone: 'from-sky-400 to-blue-500' },
  { id: 'achievements', label: 'Достижения', hint: 'Журнал героя', icon: IconAchievements, tone: 'from-amber-400 to-orange-500' },
  { id: 'friends', label: 'Друзья', hint: 'Рейтинг недели', icon: IconFriends, tone: 'from-emerald-400 to-teal-500' },
  { id: 'ideas', label: 'Идеи', hint: 'Заметки на потом', icon: IconIdeas, tone: 'from-pink-400 to-rose-500' },
  { id: 'settings', label: 'Настройки', hint: 'Профиль и фон', icon: IconSettings, tone: 'from-slate-400 to-slate-600' },
];

const IconMore = ({ className }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
  </svg>
);

const BUBBLE = 52; // диаметр круглой кнопки
const NOTCH = 34; // радиус выемки (чуть больше половины круга — зазор вокруг)

export default function MobileBottomNav({ activeView, onViewChange }) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreActive = MORE_ITEMS.some((item) => item.id === activeView);
  const activeId = isMoreOpen || moreActive ? 'more' : activeView;
  const index = Math.max(0, ITEMS.findIndex((item) => item.id === activeId));
  const ActiveIcon = ITEMS[index].icon ?? IconMore;

  // Центр активной ячейки в долях ширины панели.
  const center = (index + 0.5) / ITEMS.length;
  // Выемка — прозрачный круг в маске панели. Маска вдвое шире панели, поэтому
  // круг оказывается в нужной точке при mask-position-x = (1 - center) * 100%.
  // mask-position умеет плавно анимироваться, в отличие от формы самой маски.
  const mask = `radial-gradient(circle ${NOTCH}px at 50% 0, transparent ${NOTCH - 0.5}px, #000 ${NOTCH + 0.5}px)`;
  const maskStyle = {
    WebkitMaskImage: mask,
    maskImage: mask,
    WebkitMaskSize: '200% 100%',
    maskSize: '200% 100%',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: `${(1 - center) * 100}% 0`,
    maskPosition: `${(1 - center) * 100}% 0`,
  };

  const go = (id) => {
    if (id === 'more') {
      setIsMoreOpen((v) => !v);
      return;
    }
    setIsMoreOpen(false);
    onViewChange(id);
  };

  return (
    <>
      <nav
        data-guide="nav"
        aria-label="Мобильная навигация"
        className="mobile-nav md:hidden relative z-40 flex-shrink-0 px-3 pt-7"
        style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
      >
        <div className="relative h-16">
          {/* Сама панель с выемкой */}
          {/* Тень не может быть у самой панели: маска выемки её обрезает. В «пластике»
              тень рисует обёртка (filter: drop-shadow, см. index.css), иначе панель
              сливалась с фоном и пропадала. */}
          <div className="absolute inset-0 nav-notch-wrap" aria-hidden="true">
            <div
              className="absolute inset-0 rounded-[26px] bg-white/85 backdrop-blur-xl nav-notch neu-flat"
              style={maskStyle}
            />
          </div>

          {/* Круглая кнопка активного раздела */}
          <div
            className="absolute top-0 nav-bubble pointer-events-none"
            style={{ left: `calc(${center * 100}% - ${BUBBLE / 2}px)`, width: BUBBLE, height: BUBBLE, marginTop: -BUBBLE / 2 }}
            aria-hidden="true"
          >
            <div key={activeId} className="w-full h-full rounded-full bg-brand-500 text-white shadow-lg shadow-brand-500/40 flex items-center justify-center animate-nav-pop">
              <ActiveIcon className="w-6 h-6" />
            </div>
          </div>

          <div className="relative h-full flex">
            {ITEMS.map((item) => {
              const Icon = item.icon ?? IconMore;
              const active = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(item.id)}
                  aria-current={active && item.id !== 'more' ? 'page' : undefined}
                  aria-expanded={item.id === 'more' ? isMoreOpen : undefined}
                  className="flex-1 min-w-0 flex flex-col items-center justify-end pb-2 active:scale-95 transition-transform"
                >
                  <Icon className={`w-5 h-5 mb-1 transition-all duration-300 ${active ? 'opacity-0 -translate-y-3' : 'text-gray-500'}`} />
                  <span className={`text-[11px] leading-none select-none whitespace-nowrap transition-colors ${active ? 'text-brand-700 font-semibold' : 'text-gray-500'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {isMoreOpen && (
        <div className="md:hidden fixed inset-0 z-[60] flex items-end bg-black/30 backdrop-blur-sm animate-fade-in" onClick={() => setIsMoreOpen(false)}>
          <div
            className="w-full bg-white/95 backdrop-blur-2xl rounded-t-[32px] shadow-2xl px-4 pt-3 animate-slide-up"
            style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-gray-300/80" />
            <div className="grid grid-cols-2 gap-3">
              {MORE_ITEMS.map((item, i) => {
                const ItemIcon = item.icon;
                const active = activeView === item.id;
                // Нечётная последняя плитка — во всю ширину, без дыры справа.
                const wide = MORE_ITEMS.length % 2 === 1 && i === MORE_ITEMS.length - 1;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => go(item.id)}
                    style={{ animationDelay: `${60 + i * 50}ms` }}
                    className={`animate-tile-in flex ${wide ? 'col-span-2 flex-row items-center' : 'flex-col items-start'} gap-3 p-4 rounded-3xl text-left transition-transform active:scale-[0.97] ${
                      active ? 'bg-brand-50 ring-2 ring-brand-300' : 'bg-gray-100/80'
                    }`}
                  >
                    <span className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.tone} text-white flex items-center justify-center shadow-md`}>
                      <ItemIcon className="w-5 h-5" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-gray-800">{item.label}</span>
                      <span className="block text-xs text-gray-500 mt-0.5">{item.hint}</span>
                    </span>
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
