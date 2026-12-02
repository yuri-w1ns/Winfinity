import { useAppStore, dropSessionCaches } from '../store/useAppStore';
import { usePomodoroStore } from '../store/usePomodoroStore';
import { useChatStore } from '../store/useChatStore';

// Всё, что принадлежит вошедшему человеку и живёт дольше экрана: таймер фокуса,
// переписка с Гиром, очередь записей в базу, кэш профиля. При выходе (и при выходе
// из демо) чистим всё сразу — следующий, кто войдёт в этом браузере, начнёт с чистого.
export function resetSessionState(prevUserId) {
  dropSessionCaches(prevUserId);
  usePomodoroStore.getState().resetAll();
  useChatStore.getState().reset();
  useAppStore.getState().load(null);
}
