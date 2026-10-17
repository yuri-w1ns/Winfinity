import { useEffect } from 'react';

const NotificationToast = ({ achievement, onClose }) => {
    useEffect(() => {
        if (achievement) {
            const timer = setTimeout(onClose, 5000);
            return () => clearTimeout(timer);
        }
    }, [achievement, onClose]);

    if (!achievement) return null;

    return (
        <div className="fixed z-[10001] left-3 right-3 top-[calc(env(safe-area-inset-top)+64px)] md:left-auto md:top-auto md:right-8 md:bottom-8 animate-slide-in-right">
            <div className="relative overflow-hidden rounded-2xl bg-white/90 backdrop-blur-xl border border-white shadow-[0_12px_40px_rgba(124,58,237,0.18)] p-4 flex items-center gap-4 w-full md:w-auto md:min-w-[320px] md:max-w-sm">

                {/* Shine effect */}
                <div className="absolute inset-0 bg-gradient-to-tr from-purple-100/60 via-transparent to-tiffany/10 pointer-events-none" />

                <div className="relative w-12 h-12 flex-shrink-0 rounded-xl bg-gradient-to-br from-amber-100 to-purple-100 flex items-center justify-center text-2xl" aria-hidden="true">
                    {achievement.icon}
                </div>

                <div className="flex-1 min-w-0 relative z-10 pr-4">
                    <h4 className="text-xs font-bold text-purple-600 uppercase tracking-wider mb-0.5">
                        Новое достижение
                    </h4>
                    <h3 className="text-gray-800 font-bold text-lg leading-tight">
                        {achievement.title}
                    </h3>
                    <p className="text-gray-500 text-xs mt-1 leading-snug">
                        {achievement.description}
                    </p>
                </div>

                {/* Close Button */}
                <button type="button"
                    onClick={onClose}
                    aria-label="Закрыть"
                    className="absolute top-2 right-2 text-gray-400 hover:text-gray-700 transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>

        </div>
    );
};

export default NotificationToast;
