import React, { useEffect } from 'react';

const NotificationToast = ({ achievement, onClose }) => {
    useEffect(() => {
        if (achievement) {
            const timer = setTimeout(onClose, 5000);
            return () => clearTimeout(timer);
        }
    }, [achievement, onClose]);

    if (!achievement) return null;

    return (
        <div className="fixed bottom-8 right-8 z-50 animate-slide-in-right">
            <div className="relative overflow-hidden rounded-2xl bg-white/20 backdrop-blur-xl border border-white/40 shadow-2xl p-4 flex items-center gap-4 min-w-[320px]">

                {/* Shine effect */}
                <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent pointer-events-none" />

                {/* Icon Container using the actual SVG or Emoji from the achievement */}
                <div className="relative w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/30">
                    {typeof achievement.icon === 'string' && achievement.icon.includes('<svg') ? (
                        <div
                            className="w-7 h-7 text-white"
                            dangerouslySetInnerHTML={{ __html: achievement.icon }}
                        />
                    ) : (
                        <span className="text-2xl">{achievement.icon}</span>
                    )}
                </div>

                <div className="flex-1 relative z-10">
                    <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-0.5">
                        Достижение разблокировано!
                    </h4>
                    <h3 className="text-white font-bold text-lg leading-tight">
                        {achievement.title}
                    </h3>
                    <p className="text-gray-200 text-xs mt-1 leading-snug">
                        {achievement.description}
                    </p>
                </div>

                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-2 right-2 text-white/50 hover:text-white transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>

            <style jsx>{`
        @keyframes slide-in-right {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        .animate-slide-in-right {
          animation: slide-in-right 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }
      `}</style>
        </div>
    );
};

export default NotificationToast;
