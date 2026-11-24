import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { playSound } from '../lib/sounds';
import Avatar from './ui/Avatar';
import { rewardForLevel } from '../data/avatars';
import Confetti from './ui/Confetti';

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
    const t = setTimeout(() => setShownLevel(null), 4800);
    return () => clearTimeout(t);
  }, [shownLevel]);

  if (shownLevel == null) return null;
  const reward = rewardForLevel(shownLevel);

  return (
    <div
      className="fixed inset-0 z-[10003] flex items-center justify-center bg-black/25 backdrop-blur-[2px] animate-fade-in"
      onClick={() => setShownLevel(null)}
      // dialog, а не alert: горячие клавиши не срабатывают под открытым окном.
      role="dialog"
      aria-modal="true"
      aria-label={`Новый уровень: ${shownLevel}`}
    >
      <div className="relative flex flex-col items-center px-10 py-8 rounded-[32px] bg-white/90 border border-white shadow-[0_30px_80px_rgba(0,0,0,0.3)] animate-levelup-pop overflow-hidden">
        <Confetti />
        <div className="relative w-28 h-28 rounded-full p-1.5 bg-gradient-to-br from-amber-300 to-amber-500 animate-levelup-glow">
          <Avatar src={avatar} name={name} className="w-full h-full border-4 border-white" textClassName="text-4xl" />
        </div>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-amber-600">Новый уровень</p>
        <p className="mt-1 text-4xl font-extrabold text-gray-800">Уровень {shownLevel}</p>
        {title && <p className="mt-1 text-sm text-gray-500">{title}</p>}
        {/* Награда уровня: новая аватарка, выбрать её можно в настройках */}
        {reward && (
          <div className="mt-4 flex items-center gap-3 pl-1.5 pr-4 py-1.5 rounded-full bg-amber-50 border border-amber-200 animate-fade-in">
            <img src={reward.src} alt="" className="w-10 h-10 rounded-full" />
            <div className="text-left leading-tight">
              <p className="text-[11px] font-semibold text-amber-700">Новая аватарка</p>
              <p className="text-sm font-bold text-gray-800">{reward.name}</p>
            </div>
          </div>
        )}
        <button type="button" autoFocus onClick={() => setShownLevel(null)}
          className="relative mt-5 px-6 py-2 rounded-full text-sm font-semibold text-white bg-amber-500 hover:bg-amber-600 transition-colors">
          Круто!
        </button>
      </div>
    </div>
  );
}
