import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Выбор фона для фокуса и громкость. Это настройка этого браузера, в базу не идёт.
export const useAmbientStore = create(
  persist(
    (set) => ({
      sound: 'off',
      volume: 0.5,
      // Послушать фон прямо сейчас, без фокуса (кнопка ▶ в плеере). Не запоминается.
      preview: false,
      setSound: (sound) => set(sound === 'off' ? { sound, preview: false } : { sound }),
      setPreview: (preview) => set({ preview: Boolean(preview) }),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, Number(volume) || 0)) }),
    }),
    { name: 'winfinity_ambient', partialize: ({ sound, volume }) => ({ sound, volume }) },
  ),
);
