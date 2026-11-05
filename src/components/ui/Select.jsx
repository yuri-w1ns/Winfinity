import { useId, useRef, useState } from 'react';
import Popover from './Popover';

// Свой селектор вместо системного <select>: тот на каждой ОС выглядит по-разному
// и не умеет в тёмную тему. Управление как у обычного: стрелки, Enter, Esc.
//
// options: [{ value, label, icon? }]
export default function Select({ value, onChange, options, id, ariaLabel, className = '' }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const buttonRef = useRef(null);
  const listId = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  const openList = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (o) => {
    onChange(o.value);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onListKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, options.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(options[active]); }
    if (e.key === 'Tab') setOpen(false);
  };

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openList(); }
        }}
        className={`w-full flex items-center gap-2 text-left rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          open ? 'border-brand-400 bg-white' : 'border-gray-200 bg-white/80 hover:bg-white'
        } ${className}`}
      >
        {current?.icon && <span aria-hidden="true">{current.icon}</span>}
        <span className="flex-1 min-w-0 truncate text-gray-800">{current?.label}</span>
        <svg className={`w-4 h-4 flex-shrink-0 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <Popover anchorRef={buttonRef} open={open} onClose={() => setOpen(false)} onKeyDown={onListKey}>
        <ul id={listId} role="listbox" className="p-1.5 overflow-y-auto custom-scrollbar max-h-[inherit]">
          {options.map((o, i) => {
            const selected = o.value === value;
            return (
              <li
                key={o.value}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm ${
                  i === active ? 'bg-gray-100' : ''
                } ${selected ? 'font-semibold text-brand-700' : 'text-gray-700'}`}
              >
                {o.icon && <span className="text-base" aria-hidden="true">{o.icon}</span>}
                <span className="flex-1 min-w-0 truncate">{o.label}</span>
                {selected && (
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      </Popover>
    </>
  );
}
