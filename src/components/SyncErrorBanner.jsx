import { useAppStore } from '../store/useAppStore';

// Плашка «изменения не сохранились». Раньше ошибки базы уходили только
// в консоль, и пользователь думал, что всё сохранено.
export default function SyncErrorBanner() {
  const syncError = useAppStore((s) => s.syncError);
  const clearSyncError = useAppStore((s) => s.clearSyncError);
  const pending = useAppStore((s) => s.syncPending);
  const retrySync = useAppStore((s) => s.retrySync);

  if (!syncError) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[10000] w-[calc(100%-2rem)] max-w-md flex items-start gap-3 px-4 py-3 rounded-2xl bg-red-50/95 backdrop-blur-md border border-red-200 shadow-lg animate-fade-in"
    >
      <span className="text-lg leading-none">⚠️</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-red-700">
          {pending ? `Ждут отправки: ${pending}` : 'Изменения не сохранились'}
        </p>
        <p className="text-xs text-red-600/80 break-words">{syncError}</p>
        {/* Есть что дозаписать — повторяем; перезагрузка страницы эти записи потеряла бы. */}
        {pending ? (
          <button type="button" onClick={retrySync} className="mt-1 text-xs font-semibold text-red-700 underline">
            Повторить сейчас
          </button>
        ) : (
          <button type="button" onClick={() => window.location.reload()} className="mt-1 text-xs font-semibold text-red-700 underline">
            Перезагрузить страницу
          </button>
        )}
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
