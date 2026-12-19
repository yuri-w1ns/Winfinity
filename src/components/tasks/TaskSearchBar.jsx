import { useState } from 'react';
import { IconSearch, IconPlus, IconClose } from '../Icons';
import { useLiquidGlass } from '../../hooks/useLiquidGlass';
import { CARD_GLASS } from '../../lib/liquidGlass';

export default function TaskSearchBar({ searchQuery, onSearchChange, placeholder, onOpenCreate }) {
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const glassRef = useLiquidGlass(CARD_GLASS);

  return (
    <div className="p-3 sm:p-4 border-t border-gray-300/30 flex-shrink-0">
      <div className="max-w-3xl mx-auto flex items-center gap-2.5 sm:gap-3">
        <div
          ref={glassRef}
          className={`liquid-card relative flex items-center flex-1 h-[48px] sm:h-[60px] px-4 sm:px-6 gap-2 sm:gap-3 rounded-full overflow-hidden transition-all duration-300 ${
            isSearchFocused ? 'ring-2 ring-brand-300/50' : ''
          }`}
          style={{
            background: 'rgb(var(--white) / 0.55)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgb(var(--white) / 0.8)',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
          }}
        >
          <div
            className="absolute top-0 left-0 right-0 h-1/2 rounded-t-full pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgb(var(--white) / 0.6) 0%, rgb(var(--white) / 0) 100%)',
            }}
          />

          <input
            type="text"
            data-hotkey="search"
            aria-label="Поиск задач"
            className="flex-1 bg-transparent text-gray-800 placeholder-gray-500/70 outline-none text-sm sm:text-base font-medium relative z-10"
            placeholder={placeholder || 'Поиск...'}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            // Esc в поиске: очистить и убрать фокус
            onKeyDown={(e) => { if (e.key === 'Escape') { onSearchChange(''); e.currentTarget.blur(); } }}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
          />

          {/* На телефоне нет Esc: очистить поиск можно крестиком */}
          {searchQuery ? (
            <button type="button" onClick={() => onSearchChange('')} aria-label="Очистить поиск"
              className="relative z-10 w-8 h-8 -mr-2 rounded-full text-gray-500 hover:text-gray-700 hover:bg-white/60 flex items-center justify-center">
              <IconClose className="w-4 h-4" />
            </button>
          ) : (
            <div className="relative z-10 text-gray-500 flex items-center justify-center">
              <IconSearch className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          data-guide="add"
          aria-label="Создать"
          className="relative w-[48px] h-[48px] sm:w-[60px] sm:h-[60px] rounded-full flex items-center justify-center bg-brand-500 text-white shadow-lg shadow-brand-500/30 active:scale-95 transition-all duration-200 flex-shrink-0 group"
          title="Добавить (N)"
        >
          {/* Главное действие на экране — поэтому яркая кнопка, а не стеклянная */}
          <IconPlus className="w-6 h-6 transition-transform duration-300 group-hover:rotate-90" />
        </button>
      </div>
    </div>
  );
}
