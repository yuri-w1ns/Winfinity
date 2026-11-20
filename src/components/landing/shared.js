import { useEffect, useState } from 'react';
import { IconHealth, IconStrength, IconMind, IconSuccess } from '../Icons';
import { reducedMotion } from './motion';

export const STAT_META = {
  health: { name: 'Здоровье', icon: IconHealth, color: '#ff4f64' },
  strength: { name: 'Сила', icon: IconStrength, color: '#ffb21e' },
  mind: { name: 'Разум', icon: IconMind, color: '#2f5bff' },
  success: { name: 'Успех', icon: IconSuccess, color: '#19c37d' },
};

// Тикает раз в ms, пока вкладка видна и человек не просил меньше движения.
export function useTick(ms) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') setN((v) => v + 1); }, ms);
    return () => clearInterval(id);
  }, [ms]);
  return n;
}

