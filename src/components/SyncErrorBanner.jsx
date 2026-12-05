import { useEffect, useState } from 'react';
import { useAppStore, hasPendingRetries } from '../store/useAppStore';

// Плашка «изменения не сохранились». Раньше ошибки базы уходили только
// в консоль, и пользователь думал, что всё сохранено.
// «Повторить» отправляет недошедшие изменения ещё раз (перезагрузка их бы потеряла).
// Когда сеть возвращается (и раз в 30 секунд), повтор запускается сам.
export default function SyncErrorBanner() {
  const syncError = useAppStore((s) => s.syncError);
  const clearSyncError = useAppStore((s) => s.clearSyncError);
  const retrySync = useAppStore((s) => s.retrySync);
  const [retrying, setRetrying] = useState(false);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);

  useEffect(() => {
    const onOnline = () => {
      setOffline(false);
      if (useAppStore.getState().syncError) useAppStore.getState().retrySync();
    };
    const onOffline = () => setOffline(true);
    // Сеть могла «вернуться» без события online (сервер лежал, а не Wi-Fi):
    // пока есть недошедшие записи, пробуем ещё раз каждые 30 секунд.
    const timer = setInterval(() => {
      if (navigator.onLine !== false && hasPendingRetries()) useAppStore.getState().retrySync();
    }, 30000);
    // Закрыть вкладку с недошедшими изменениями — браузер переспросит.
    const onBeforeUnload = (e) => {
      if (!hasPendingRetries()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  // Нет сети, а ошибки ещё нет: честно предупреждаем заранее.
  const isLocal = useAppStore((s) => s.isLocal);
  if (offline && !syncError && !isLocal) {
    return (
      // Фон задан явно, как у тостов: в тёмной теме gray-900 становится светлым,
      // и белый текст на нём не читался (контраст 1.1:1).
      <div
        role="status"
        className="neu-skip fixed bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[10000] px-4 py-2 rounded-full text-white text-xs font-medium shadow-lg animate-fade-in"
        style={{ backgroundColor: 'rgb(23 25 35 / 0.92)', color: '#fff' }}
      >
        Нет сети. Изменения отправятся, когда она вернётся
      </div>
    );
  }
  if (!syncError) return null;

  // Нечего повторять (например, не загрузились данные при входе) — помогает только перезагрузка.
  const canRetry = hasPendingRetries();
  const retry = async () => {
    if (!canRetry) { window.location.reload(); return; }
    setRetrying(true);
    try { await retrySync(); } finally { setRetrying(false); }
  };

  return (
    <div
      role="alert"
      className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[10000] w-[calc(100%-2rem)] max-w-md flex items-start gap-3 px-4 py-3 rounded-2xl bg-red-50/95 backdrop-blur-md border border-red-200 shadow-lg animate-fade-in"
    >
      <span className="text-lg leading-none" aria-hidden="true">⚠️</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-red-700">Изменения не сохранились</p>
        <p className="text-xs text-red-600/80 break-words">{syncError}</p>
        <button
          type="button"
          onClick={retry}
          disabled={retrying}
          className="mt-1 text-xs font-semibold text-red-700 underline disabled:opacity-60"
        >
          {retrying ? 'Отправляю…' : canRetry ? 'Повторить' : 'Перезагрузить страницу'}
        </button>
      </div>
      <button
        type="button"
        onClick={clearSyncError}
        className="text-red-400 hover:text-red-600 text-sm"
        aria-label="Закрыть"
      >
        ✕
      </button>
    </div>
  );
}
