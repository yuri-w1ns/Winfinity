import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { XP_EVENT, resetXp } from './motion';

// Уровень гостя прямо в меню: опыт за то, что он пробует страницу. На 2-м уровне —
// конфетти и предложение сохранить прогресс, как поздравление с уровнем в приложении.

const PER_LEVEL = 100;
// Конфетти без случайности в рендере: направления и цвета считаются от номера.
const COLORS = ['#ef4444', '#f97316', '#8b5cf6', '#eab308', '#0abab5', '#10b981'];
const BITS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.2;
  const d = 120 + ((i * 37) % 90);
  return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d * 0.8 - 60), r: (i * 47) % 360, c: COLORS[i % COLORS.length] };
});

export default function PageXp({ onSignup }) {
  const [xp, setXp] = useState(0);
  const [pop, setPop] = useState(null);
  const [party, setParty] = useState(0);
  const timer = useRef(0);
  const self = useRef(null);
  // Поздравление рисуем в корне страницы: внутри меню (у него transform) fixed прилип бы к меню.
  const [host, setHost] = useState(null);
  useEffect(() => { setHost(self.current?.closest('.lp') || null); }, []);

  useEffect(() => {
    resetXp();
    const on = (e) => {
      const { xp: add, label, id } = e.detail;
      setXp((v) => {
        const next = v + add;
        if (Math.floor(next / PER_LEVEL) > Math.floor(v / PER_LEVEL)) setParty(1 + Math.floor(next / PER_LEVEL));
        return next;
      });
      setPop({ add, label, id });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setPop(null), 1800);
    };
    window.addEventListener(XP_EVENT, on);
    return () => { window.removeEventListener(XP_EVENT, on); clearTimeout(timer.current); };
  }, []);

  useEffect(() => {
    if (!party) return undefined;
    const t = setTimeout(() => setParty(0), 9000);
    return () => clearTimeout(t);
  }, [party]);

  const level = 1 + Math.floor(xp / PER_LEVEL);
  const into = (xp % PER_LEVEL) / PER_LEVEL;

  return (
    <>
      <span ref={self} className={`lp-xp ${pop ? 'is-pop' : ''}`} title="Опыт за эту страницу">
        <span className="lp-xp-lvl">ур. {level}</span>
        <span className="lp-xp-bar"><i style={{ width: `${Math.max(4, into * 100)}%` }} /></span>
        {pop && <span key={pop.id} className="lp-xp-pop" aria-hidden="true">+{pop.add} XP<small>{pop.label}</small></span>}
        <span className="sr-only" aria-live="polite">{pop ? `+${pop.add} опыта: ${pop.label}` : ''}</span>
      </span>
      {party > 0 && host && createPortal(
        <div className="k-window lp-lvl-toast" role="status">
          <span className="lp-confetti" aria-hidden="true">
            {BITS.map((b, i) => <i key={i} style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--r': `${b.r}deg`, background: b.c }} />)}
          </span>
          <b className="lp-lvl-toast-n">{party}</b>
          <span className="lp-lvl-toast-t">
            <b>Уровень {party}, просто пока листал</b>
            <small>В приложении так растёт каждый твой день. Сохрани прогресс в аккаунте.</small>
          </span>
          <button type="button" className="lp-btn lp-btn--sm" onClick={onSignup}>Создать аккаунт</button>
          <button type="button" className="lp-lvl-toast-x" aria-label="Закрыть" onClick={() => setParty(0)}>×</button>
        </div>,
        host,
      )}
    </>
  );
}
