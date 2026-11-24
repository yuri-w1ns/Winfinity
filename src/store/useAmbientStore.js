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
      // Пауза, нажатая во время фокуса: без неё фокус сразу включал звук обратно.
      // Снимается, когда фокус закончился или встал на паузу (useFocusAmbient).
      muted: false,
      setSound: (sound) => set(sound === 'off' ? { sound, preview: false } : { sound, muted: false }),
      setPreview: (preview) => set({ preview: Boolean(preview), muted: !preview }),
      unmute: () => set({ muted: false }),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, Number(volume) || 0)) }),
    }),
    { name: 'winfinity_ambient', partialize: ({ sound, volume }) => ({ sound, volume }) },
  ),
);

// Играет ли фон: сам слушаешь (preview) или идёт фокус, и пауза не нажата.
export const isAmbientOn = (state, focusing) => !state.muted && (state.preview || focusing);
