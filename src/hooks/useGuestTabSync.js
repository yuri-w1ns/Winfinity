import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { GUEST_KEYS } from '../lib/localStore';

const GUEST_KEY_SET = new Set(Object.values(GUEST_KEYS));

// Демо открыто в двух вкладках. Каждая хранит свой список в памяти и при сохранении
// пишет его в localStorage целиком — последняя вкладка затирала задачи первой.
// Событие storage приходит в ОСТАЛЬНЫЕ вкладки, когда одна из них что-то записала:
// перечитываем данные гостя, и следующая запись уже включает чужие изменения.
export function useGuestTabSync() {
  useEffect(() => {
    let timer = null;
    const onStorage = (e) => {
      // key === null — в другой вкладке очистили всё хранилище (localStorage.clear()):
      // перечитываем тоже, иначе эта вкладка записала бы старые данные обратно.
      if (e.key !== null && !GUEST_KEY_SET.has(e.key)) return;
      const { user, isLocal } = useAppStore.getState();
      if (!user || !isLocal) return;
      // Одно действие пишет несколько ключей подряд — перечитываем один раз.
      clearTimeout(timer);
      timer = setTimeout(() => useAppStore.getState().reloadLocal(), 50);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
}
