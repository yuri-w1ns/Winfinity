import { useEffect, useRef, useState } from 'react';

// Ответы, которые уже «допечатались»: при возврате в чат не печатаем их заново.
const revealed = new Set();
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Текст Гира появляется плавно, как в чатах с нейросетями: даже если кусок
// пришёл целиком, буквы «допечатываются» за доли секунды, а не прыгают.
export default function StreamText({ id, text, fresh, streaming }) {
  const animate = fresh && !revealed.has(id) && !reducedMotion();
  const [shown, setShown] = useState(animate ? 0 : text.length);
  const shownRef = useRef(shown);

  // Догоняем пришедший текст по кадрам и останавливаемся, когда догнали.
  useEffect(() => {
    if (!animate) return undefined;
    let raf;
    const tick = () => {
      const left = text.length - shownRef.current;
      if (left <= 0) return;
      // Чем больше отстали, тем быстрее догоняем: длинный ответ не печатается минуту.
      shownRef.current += Math.max(1, Math.ceil(left / 12));
      setShown(shownRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animate, text]);

  const done = !animate || (!streaming && shown >= text.length);
  useEffect(() => {
    if (done && fresh) revealed.add(id);
  }, [done, fresh, id]);

  const visible = animate ? text.slice(0, shown) : text;
  return (
    <>
      {visible}
      {!done && <span className="stream-caret" aria-hidden="true" />}
    </>
  );
}

