import { useLiquidGlass } from '../../hooks/useLiquidGlass';
import { CARD_GLASS } from '../../lib/liquidGlass';
// Табы «Цели / Задачи» в виде переключателя на светлой подложке:
// подписи читаются на любом фоне, даже тёмном (раньше серый текст терялся).
export default function TaskTabs({ activeTab, onTabChange, tabs, counts }) {
  const glassRef = useLiquidGlass(CARD_GLASS);
  return (
    <div className="flex justify-center px-3 sm:px-6 pt-3 pb-2 sm:pt-2 sm:pb-3 flex-shrink-0">
      <div ref={glassRef} data-guide="tabs" className="liquid-card flex w-full sm:w-auto p-1 rounded-2xl bg-white/55 border border-white/70 shadow-[0_2px_10px_rgba(0,0,0,0.05)]">
        {tabs.map((tab) => {
          const count = counts?.[tab.id] ?? 0;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={isActive}
              className={`flex-1 sm:flex-none sm:min-w-[120px] px-4 sm:px-6 py-2 rounded-xl text-sm font-medium flex items-center justify-center gap-1.5 transition-colors active:scale-95 ${
                isActive ? 'bg-white text-gray-900 font-semibold shadow-sm' : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
              }`}
              onClick={() => onTabChange(tab.id)}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full leading-none ${
                  isActive ? 'bg-brand-600 text-white' : 'bg-gray-500/15 text-gray-600'
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
