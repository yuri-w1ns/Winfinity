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

  startLoading: (userId) => set({ userId, loaded: false, messages: [], added: [] }),
  setLoaded: (messages) => set({ messages, loaded: true }),
  setMessages: (update) => set((s) => ({ messages: typeof update === 'function' ? update(s.messages) : update })),
  markAdded: (key) => set((s) => ({ added: [...s.added, key] })),
}));
