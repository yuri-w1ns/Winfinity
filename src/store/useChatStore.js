import { create } from 'zustand';

// Переписка с Гиром живёт здесь, а не в useState экрана чата.
// Экран размонтируется при переходе на другую вкладку, а стор — нет,
// поэтому при возвращении сообщения уже на месте и база не дёргается заново.
// userId — чья история загружена: при смене аккаунта грузим заново.
export const useChatStore = create((set) => ({
  userId: null,
  loaded: false,
  messages: [],
  added: [], // «id сообщения:номер задания», уже добавленные в список
  // Ответ ещё идёт. Здесь, а не в useState экрана: ушёл на другую вкладку и вернулся —
  // кнопка по-прежнему занята, второй параллельный запрос не уйдёт.
  sending: false,

  startLoading: (userId) => set({ userId, loaded: false, messages: [], added: [] }),
  setLoaded: (messages) => set({ messages, loaded: true }),
  setMessages: (update) => set((s) => ({ messages: typeof update === 'function' ? update(s.messages) : update })),
  markAdded: (key) => set((s) => ({ added: [...s.added, key] })),
  setSending: (sending) => set({ sending }),
  // Выход из аккаунта: переписка прошлого человека не должна остаться на экране.
  reset: () => set({ userId: null, loaded: false, messages: [], added: [], sending: false }),
}));
