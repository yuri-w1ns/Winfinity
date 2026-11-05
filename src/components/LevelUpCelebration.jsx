import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { playSound } from '../lib/sounds';
import Avatar from './ui/Avatar';

const COLORS = ['#fbbf24', '#2dd4bf', '#a78bfa', '#f472b6', '#60a5fa'];
// Конфетти: раскладка фиксированная (не случайная), чтобы рендер был предсказуемым.
const PIECES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 6) * 0.07,
  color: COLORS[i % COLORS.length],
  drift: ((i % 5) - 2) * 18,
  rotate: (i * 47) % 360,
}));

// Праздник нового уровня: кольцо вспыхивает, фанфара, «Уровень N!».
// Срабатывает только на рост уровня во время работы, а не при загрузке данных.
export default function LevelUpCelebration({ level, title, name, avatar }) {
  const ready = useAppStore((s) => !s.loading && Boolean(s.user));
  const prev = useRef(null);
  const [shownLevel, setShownLevel] = useState(null);

  useEffect(() => {
    if (!ready) { prev.current = null; return; }
    if (prev.current != null && level > prev.current) {
      setShownLevel(level);
      playSound('levelup');
    }
    prev.current = level;
  }, [level, ready]);

  useEffect(() => {
    if (shownLevel == null) return undefined;
    const t = setTimeout(() => setShownLevel(null), 3800);
    return () => clearTimeout(t);
  }, [shownLevel]);

  if (shownLevel == null) return null;

  return (
    <div
      className="fixed inset-0 z-[10003] flex items-center justify-center bg-black/25 backdrop-blur-[2px] animate-fade-in"
      onClick={() => setShownLevel(null)}
      role="alert"
    >
      <div className="relative flex flex-col items-center px-10 py-8 rounded-[32px] bg-white/90 border border-white shadow-[0_30px_80px_rgba(0,0,0,0.3)] animate-levelup-pop overflow-hidden">
        {PIECES.map((p, i) => (
          <span
            key={i}
            className="absolute top-0 w-2 h-3 rounded-[2px] animate-confetti"
            style={{
              left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s`,
              '--drift': `${p.drift}px`, '--rot': `${p.rotate}deg`,
            }}
            aria-hidden="true"
          />
        ))}
        <div className="relative w-28 h-28 rounded-full p-1.5 bg-gradient-to-br from-amber-300 to-amber-500 animate-levelup-glow">
          <Avatar src={avatar} name={name} className="w-full h-full border-4 border-white" textClassName="text-4xl" />
        </div>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-amber-600">Новый уровень</p>
        <p className="mt-1 text-4xl font-extrabold text-gray-800">Уровень {shownLevel}</p>
        {title && <p className="mt-1 text-sm text-gray-500">{title}</p>}
      </div>
    </div>
  );
}
