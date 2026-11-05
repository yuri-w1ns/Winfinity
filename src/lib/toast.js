import { create } from 'zustand';

// Короткие уведомления внизу экрана, с кнопкой действия (например «Отменить»).
//   showToast({ message: 'Задача удалена', actionText: 'Отменить', onAction: () => ... })
// Новый тост вытесняет старый. Сам исчезает через duration мс.

let timer = null;

export const useToastStore = create((set) => ({
  toast: null, // { id, message, actionText, onAction }
  hide: () => {
    clearTimeout(timer);
    set({ toast: null });
  },
  show: (toast) => {
    clearTimeout(timer);
    const id = Date.now() + Math.random();
    set({ toast: { ...toast, id } });
    timer = setTimeout(() => {
      // Закрываем только «свой» тост: если успел появиться новый — не трогаем.
      if (useToastStore.getState().toast?.id === id) set({ toast: null });
    }, toast.duration ?? 5000);
  },
}));

export const showToast = (toast) => useToastStore.getState().show(toast);
