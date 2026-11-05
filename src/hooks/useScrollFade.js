import { useEffect, useRef, useState } from 'react';

// Есть ли ещё контент ниже видимой части? Нужно, чтобы показывать затухание
// внизу прокручиваемого блока только когда реально есть что листать.
// active — блок сейчас на экране (например, сайдбар раскрыт): эффект перезапускается.
export function useScrollFade(active = true) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) { setMore(false); return undefined; }
    const check = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(el);
    if (ro && el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', check);
      ro?.disconnect();
    };
  }, [active]);

  return [ref, more];
}
