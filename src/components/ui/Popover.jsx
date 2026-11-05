import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Всплывающая панель под кнопкой (список селектора, выбор эмодзи).
// Рисуется поверх всего (портал в body), сама решает, открыться вниз или вверх,
// закрывается по клику мимо и по Esc. Esc ловим раньше модального окна
// и помечаем обработанным, чтобы закрылась только панель, а не всё окно.
export default function Popover({ anchorRef, open, onClose, onKeyDown, width = 'anchor', className = '', children }) {
  const panelRef = useRef(null);
  const [pos, setPos] = useState(null);
  const onCloseRef = useRef(onClose);
  const onKeyRef = useRef(onKeyDown);
  useEffect(() => { onCloseRef.current = onClose; onKeyRef.current = onKeyDown; });

  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      const panel = panelRef.current;
      if (!a || !panel) return;
      const margin = 8;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = width === 'anchor' ? a.width : Math.min(width, vw - margin * 2);
      const h = panel.offsetHeight;
      const below = vh - a.bottom - margin;
      const up = h > below && a.top - margin > below;
      const left = Math.min(Math.max(margin, a.left), vw - w - margin);
      setPos({
        left,
        width: w,
        top: up ? Math.max(margin, a.top - h - 6) : a.bottom + 6,
        maxHeight: Math.max(160, (up ? a.top : below) - 12),
        origin: up ? 'bottom' : 'top',
      });
    };
    place();
    const ro = new ResizeObserver(place);
    if (panelRef.current) ro.observe(panelRef.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, anchorRef, width]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (panelRef.current?.contains(e.target) || anchorRef.current?.contains(e.target)) return;
      onCloseRef.current?.();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        anchorRef.current?.focus?.();
        return;
      }
      onKeyRef.current?.(e);
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, anchorRef]);

  if (!open) return null;
  return createPortal(
    <div
      ref={panelRef}
      className={`fixed z-[10001] animate-popover-in rounded-2xl bg-white/[0.98] border border-gray-200/80 shadow-[0_16px_48px_rgba(0,0,0,0.18)] overflow-hidden ${className}`}
      style={pos
        ? { top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight, transformOrigin: pos.origin }
        : { top: -9999, left: -9999, visibility: 'hidden' }}
    >
      {children}
    </div>,
    document.body,
  );
}
