import { useRef, useState } from 'react';
import Popover from './Popover';
import { EMOJI_CATEGORIES } from '../../data/emoji';
import { extractSingleEmoji, isEmoji } from '../../utils/emoji';

// Большая кнопка с иконкой: по нажатию открывается полный список эмодзи
// по разделам, как на телефоне. Внизу поле, куда можно вставить любой эмодзи
// (или открыть системную панель Win + . / Ctrl + Cmd + Space).
export default function EmojiField({ value, onChange, fallback = '📁', className = '', label = 'Иконка' }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(EMOJI_CATEGORIES[0].id);
  const buttonRef = useRef(null);
  const gridRef = useRef(null);
  const current = EMOJI_CATEGORIES.find((c) => c.id === category);

  const pick = (emoji) => {
    onChange(emoji);
    setOpen(false);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`${label}: ${value || fallback}. Выбрать другую`}
        aria-expanded={open}
        title="Выбрать эмодзи"
        className={`flex-shrink-0 flex items-center justify-center rounded-2xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          open ? 'border-brand-400 bg-white' : 'border-gray-300 bg-white/90 hover:bg-white hover:border-brand-300'
        } ${className || 'w-14 h-14 text-3xl'}`}
      >
        {value || fallback}
      </button>
      <Popover anchorRef={buttonRef} open={open} onClose={() => setOpen(false)} width={336}>
        <div className="flex flex-col max-h-[inherit]">
          <div className="flex gap-0.5 p-1.5 border-b border-gray-200/70 overflow-x-auto no-scrollbar" role="tablist" aria-label="Разделы эмодзи">
            {EMOJI_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={c.id === category}
                title={c.label}
                onClick={() => { setCategory(c.id); gridRef.current?.scrollTo?.({ top: 0 }); }}
                className={`flex-1 min-w-8 h-9 rounded-xl text-lg flex items-center justify-center transition-colors ${
                  c.id === category ? 'bg-brand-100' : 'hover:bg-gray-100'
                }`}
              >
                {c.icon}
              </button>
            ))}
          </div>
          <p className="px-3 pt-2 text-xs font-medium text-gray-500">{current.label}</p>
          <div ref={gridRef} className="grid grid-cols-8 gap-0.5 p-2 overflow-y-auto custom-scrollbar flex-1 min-h-0 max-h-56">
            {current.emoji.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => pick(e)}
                className={`aspect-square rounded-lg text-[22px] flex items-center justify-center transition-transform hover:bg-gray-100 hover:scale-110 ${
                  e === value ? 'bg-brand-100' : ''
                }`}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="p-2 border-t border-gray-200/70">
            <input
              type="text"
              placeholder="Или вставь свой эмодзи"
              aria-label="Свой эмодзи"
              onChange={(e) => {
                const emoji = extractSingleEmoji(e.target.value);
                if (isEmoji(emoji)) pick(emoji);
              }}
              className="w-full px-3 py-2 rounded-xl bg-gray-100 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>
      </Popover>
    </>
  );
}
