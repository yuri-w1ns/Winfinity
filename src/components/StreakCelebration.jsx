import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { playSound } from '../lib/sounds';
import { STREAK_TIERS } from '../lib/streak';
import { IconFlame } from './Icons';
import Confetti from './ui/Confetti';

// Праздник серии 7 / 30 / 100 дней: новая рамка-пламя у аватарки.
// Следим за лучшей серией: повторно дойти до 7 после обрыва — не новая награда.
// Как и праздник уровня, срабатывает только на рост во время работы, а не при загрузке.
export default function StreakCelebration({ best }) {
  const ready = useAppStore((s) => !s.loading && Boolean(s.user));
  const prev = useRef(null);
  const [tier, setTier] = useState(null);

  useEffect(() => {
    if (!ready) { prev.current = null; return; }
    if (prev.current != null && best > prev.current) {
      const reached = STREAK_TIERS.filter((t) => prev.current < t.days && best >= t.days).pop();
      if (reached) {
        setTier(reached);
        playSound('levelup');
      }
    }
    prev.current = best;
  }, [best, ready]);

  useEffect(() => {
    if (!tier) return undefined;
    const t = setTimeout(() => setTier(null), 4800);
    return () => clearTimeout(t);
  }, [tier]);

  if (!tier) return null;
  const [from, to] = tier.colors;

  return (
    <div
      className="fixed inset-0 z-[10003] flex items-center justify-center bg-black/25 backdrop-blur-[2px] animate-fade-in"
      onClick={() => setTier(null)}
      role="alert"
    >
      <div className="relative flex flex-col items-center px-10 py-8 rounded-[32px] bg-white/90 border border-white shadow-[0_30px_80px_rgba(0,0,0,0.3)] animate-levelup-pop overflow-hidden text-center">
        <Confetti colors={[from, to, '#fbbf24', '#f87171']} />
        <div
          className="relative w-24 h-24 rounded-full flex items-center justify-center animate-levelup-glow shadow-lg"
          style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
        >
          <IconFlame className="w-12 h-12" style={{ color: '#fff', filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / 0.3))' }} />
        </div>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-amber-600">Серия</p>
        <p className="mt-1 text-4xl font-extrabold text-gray-800">{tier.days} дней подряд</p>
        <p className="mt-2 text-sm text-gray-500 max-w-[16rem]">
          Награда: <span className="font-semibold text-gray-700">{tier.name}</span> у аватарки. Она останется, даже если серия прервётся.
        </p>
      </div>
    </div>
  );
}
