import { create } from 'zustand';

// Короткие уведомления внизу экрана, с кнопкой действия (например «Отменить»).
//   showToast({ message: 'Задача удалена', actionText: 'Отменить', onAction: () => ... })
// Тосты стоят стопкой (до MAX_TOASTS): раньше новый вытеснял старый, и если удалить
// две задачи подряд, «Отменить» у первой пропадало. Каждый исчезает через duration мс.

export const MAX_TOASTS = 3;
const timers = new Map();

export const useToastStore = create((set, get) => ({
  toasts: [], // [{ id, message, actionText, onAction }], старые сверху
  hide: (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
  show: (toast) => {
    const id = Date.now() + Math.random();
    const toasts = [...get().toasts, { ...toast, id }];
    // Лишние (самые старые) уходят сразу.
    while (toasts.length > MAX_TOASTS) {
      const old = toasts.shift();
      clearTimeout(timers.get(old.id));
      timers.delete(old.id);
    }
    set({ toasts });
    timers.set(id, setTimeout(() => get().hide(id), toast.duration ?? 5000));
    return id;
  },
}));

export const showToast = (toast) => useToastStore.getState().show(toast);
