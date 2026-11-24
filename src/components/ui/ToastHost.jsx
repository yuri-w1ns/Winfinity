import { useToastStore } from '../../lib/toast';

// Тосты над нижней панелью, стопкой. На телефоне — над навигацией.
export default function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const hide = useToastStore((s) => s.hide);
  if (!toasts.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-24 md:bottom-8 z-[10002] flex flex-col items-center gap-2 px-4 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="neu-skip pointer-events-auto flex items-center gap-3 pl-4 pr-2 py-2 rounded-2xl bg-gray-900/90 text-white text-sm shadow-[0_10px_30px_rgba(0,0,0,0.25)] backdrop-blur-md animate-popover-in"
          style={{ backgroundColor: 'rgb(23 25 35 / 0.92)' }}
        >
          <span>{toast.message}</span>
          {toast.actionText && (
            <button
              type="button"
              onClick={() => { toast.onAction?.(); hide(toast.id); }}
              className="px-3 py-1.5 rounded-xl font-semibold text-teal-300 hover:bg-white/10 transition-colors"
            >
              {toast.actionText}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
