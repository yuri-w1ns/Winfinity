import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Выбор фона для фокуса и громкость. Это настройка этого браузера, в базу не идёт.
export const useAmbientStore = create(
  persist(
    (set) => ({
      sound: 'off',
      volume: 0.5,
      setSound: (sound) => set({ sound }),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, Number(volume) || 0)) }),
    }),
    { name: 'winfinity_ambient' },
  ),
);
