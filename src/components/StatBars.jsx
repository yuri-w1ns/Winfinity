import { IconHealth, IconStrength, IconMind, IconSuccess } from './Icons';

const STATS = [
  { key: 'health', label: 'Здоровье', Icon: IconHealth, color: 'from-red-400 to-red-600' },
  { key: 'strength', label: 'Сила', Icon: IconStrength, color: 'from-orange-400 to-orange-600' },
  { key: 'mind', label: 'Разум', Icon: IconMind, color: 'from-purple-400 to-purple-600' },
  { key: 'success', label: 'Успех', Icon: IconSuccess, color: 'from-yellow-400 to-yellow-600' },
];

const TREND = {
  up: { symbol: '↑', className: 'text-green-600', title: 'Растёт по сравнению с прошлой неделей' },
  down: { symbol: '↓', className: 'text-red-500', title: 'Падает по сравнению с прошлой неделей' },
  flat: null,
};

// Полоски характеристик с трендом за неделю и пометкой «падает».
// Общий компонент для боковой панели и мобильного профиля
// (раньше разметка была скопирована в оба файла).
export default function StatBars({ userStats }) {
  return (
    <div className="space-y-3">
      {STATS.map((stat) => {
        const value = userStats?.[stat.key] || {};
        const current = value.current || 0;
        const max = value.max || 100;
        const trend = TREND[value.trend];
        return (
          <div key={stat.key}>
            <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
              <span className="flex items-center gap-1.5 font-medium">
                <stat.Icon className="w-4 h-4" />
                <span>{stat.label}</span>
                {value.fading && (
                  <span className="text-[10px] font-semibold text-amber-600" title="Давно не было активности — характеристика тает">
                    падает
                  </span>
                )}
              </span>
              <span className="font-bold text-gray-700">
                {trend && (
                  <span className={`mr-1 ${trend.className}`} title={trend.title}>{trend.symbol}</span>
                )}
                {current}/{max}
              </span>
            </div>
            <div className="h-2.5 bg-gray-200/50 rounded-full overflow-hidden shadow-inner">
              <div
                className={`h-full bg-gradient-to-r ${stat.color} rounded-full transition-all duration-700`}
                style={{ width: `${Math.min(100, (current / max) * 100)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
