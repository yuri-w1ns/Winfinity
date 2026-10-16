import { useState } from 'react';
import { IconSearch, IconPlus } from '../Icons';

export default function TaskSearchBar({ searchQuery, onSearchChange, placeholder, onOpenCreate }) {
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  return (
    <div className="p-3 sm:p-4 border-t border-gray-300/30 flex-shrink-0">
      <div className="max-w-3xl mx-auto flex items-center gap-2.5 sm:gap-3">
        <div
          className={`relative flex items-center flex-1 h-[48px] sm:h-[60px] px-4 sm:px-6 gap-2 sm:gap-3 rounded-full overflow-hidden transition-all duration-300 ${
            isSearchFocused ? 'ring-2 ring-purple-300/50' : ''
          }`}
          style={{
            background: 'rgba(255, 255, 255, 0.55)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255, 255, 255, 0.8)',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
          }}
        >
          <div
            className="absolute top-0 left-0 right-0 h-1/2 rounded-t-full pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 100%)',
            }}
          />

          <input
            type="text"
            className="flex-1 bg-transparent text-gray-800 placeholder-gray-500/70 outline-none text-sm sm:text-base font-medium relative z-10"
            placeholder={placeholder || 'Поиск...'}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
          />

          <div className="relative z-10 text-gray-500 flex items-center justify-center">
            <IconSearch className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          data-guide="add"
          aria-label="Создать"
          className="relative w-[48px] h-[48px] sm:w-[60px] sm:h-[60px] rounded-full flex items-center justify-center text-gray-700 hover:text-purple-600 hover:scale-105 active:scale-95 transition-all duration-200 overflow-hidden flex-shrink-0 group"
          style={{
            background: 'rgba(255, 255, 255, 0.55)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255, 255, 255, 0.8)',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
          }}
          title="Добавить"
        >
          <div
            className="absolute top-0 left-0 right-0 h-1/2 rounded-t-full pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 100%)',
            }}
          />
          <IconPlus className="w-6 h-6 relative z-10 transition-transform duration-300 group-hover:rotate-90 text-gray-600 group-hover:text-purple-600" />
        </button>
      </div>
    </div>
  );
}
