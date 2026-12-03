import { useState } from 'react';
import { createPortal } from 'react-dom';

// Подсказка при наведении: название и горячая клавиша. Рисуется в портале,
// поэтому её не обрезает прокрутка сайдбара. Только для мыши (на телефоне hover нет).
export default function HoverTip({ label, hotkey, side = 'top', children }) {
  const [rect, setRect] = useState(null);
  const show = (e) => {
    if (!window.matchMedia?.('(hover: hover)').matches) return;
    const el = e.currentTarget.firstElementChild;
    if (el) setRect(el.getBoundingClientRect());
  };
  const hide = () => setRect(null);

  const style = rect && (side === 'right'
    ? { left: rect.right + 10, top: rect.top + rect.height / 2, transform: 'translateY(-50%)' }
    : { left: rect.left + rect.width / 2, top: rect.top - 8, transform: 'translate(-50%, -100%)' });

  return (
    <span className="contents" onMouseEnter={show} onMouseLeave={hide} onMouseDown={hide}>
      {children}
      {rect && createPortal(
        <span
          role="tooltip"
          style={{ ...style, background: 'rgb(17 24 39 / 0.92)' }}
          className="neu-skip fixed z-[10000] pointer-events-none flex items-center gap-2 whitespace-nowrap rounded-lg text-white text-xs font-medium px-2.5 py-1.5 shadow-lg animate-fade-in"
        >
          {label}
          {/* Цвета явные: в тёмной теме «white» означает цвет карточек, и клавиша становилась невидимой. */}
          {hotkey && <kbd className="min-w-[1.25rem] text-center rounded px-1 font-sans text-[11px]" style={{ background: 'rgb(255 255 255 / 0.15)', color: 'rgb(255 255 255 / 0.8)' }}>{hotkey}</kbd>}
        </span>,
        document.body,
      )}
    </span>
  );
}
