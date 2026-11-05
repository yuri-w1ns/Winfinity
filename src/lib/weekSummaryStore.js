import { create } from 'zustand';

// Какая неделя сейчас открыта в окне «Итоги недели» (null — окно закрыто).
export const useWeekSummaryStore = create((set) => ({
  start: null,
  open: (start) => set({ start }),
  close: () => set({ start: null }),
}));
