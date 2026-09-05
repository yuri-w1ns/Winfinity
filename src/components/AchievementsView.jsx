import React from 'react';
import { IconClose } from './Icons';

const AchievementsView = ({ achievements, unlockedIds, onClose }) => {
    const unlockedCount = unlockedIds.length;
    const totalCount = achievements.length;
    const progress = Math.round((unlockedCount / totalCount) * 100);

    return (
        <div className="flex-1 h-full overflow-y-auto p-4 sm:p-8 custom-scrollbar relative">
            {/* Close Button */}
            {onClose && (
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 sm:top-6 sm:right-6 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full hover:bg-red-100 transition-all text-red-400 hover:text-red-600 z-20"
                    title="Закрыть"
                >
                    <IconClose className="w-5 h-5" />
                </button>
            )}

            {/* Header Section */}
            <div className="mb-6 sm:mb-10 text-center relative z-10">
                <h2 className="text-2xl sm:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-amber-400 to-orange-500 mb-2 sm:mb-3 drop-shadow-sm">
                    Зал Славы
                </h2>
                <p className="text-gray-500 font-medium tracking-wide">Ваш путь к совершенству</p>

                {/* Main Progress Bar */}
                <div className="mt-8 max-w-lg mx-auto bg-gray-200/20 backdrop-blur-sm p-4 rounded-2xl border border-white/20 shadow-xl">
                    <div className="flex justify-between text-sm font-semibold text-gray-600 mb-2 px-1">
                        <span>Общий прогресс</span>
                        <span className="text-amber-600">{progress}%</span>
                    </div>
                    <div className="h-4 bg-gray-200/50 rounded-full overflow-hidden shadow-inner ring-1 ring-black/5">
                        <div
                            className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 transition-all duration-1000 shadow-[0_0_10px_rgba(251,191,36,0.5)]"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <div className="mt-2 text-xs text-center text-gray-400">
                        Открыто {unlockedCount} из {totalCount} достижений
                    </div>
                </div>
            </div>

            {/* Achievements Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 pb-20 max-w-7xl mx-auto">
                {achievements.map((achievement) => {
                    const isUnlocked = unlockedIds.includes(achievement.id);

                    return (
                        <div
                            key={achievement.id}
                            className={`
                                group relative overflow-hidden rounded-2xl p-5
                                transition-all duration-500 border
                                ${isUnlocked
                                    ? 'bg-white/40 border-amber-500/30 shadow-lg hover:shadow-amber-500/20 hover:-translate-y-1'
                                    : 'bg-gray-100/5 border-gray-200/20 opacity-60 grayscale hover:opacity-100 hover:grayscale-0'
                                }
                            `}
                        >
                            {/* Shine Effect for Unlocked */}
                            {isUnlocked && (
                                <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                            )}

                            <div className="flex flex-col items-center text-center relative z-10">
                                {/* Icon Circle */}
                                <div
                                    className={`
                                        w-16 h-16 rounded-2xl mb-4 flex items-center justify-center
                                        transition-transform duration-500 group-hover:scale-110
                                        ${isUnlocked
                                            ? 'bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-lg shadow-orange-500/30 ring-2 ring-white/50'
                                            : 'bg-gray-200/50 text-gray-400 shadow-inner'
                                        }
                                    `}
                                >
                                    <div className="w-8 h-8" dangerouslySetInnerHTML={{ __html: achievement.icon }} />
                                </div>

                                <h3 className={`font-bold text-lg mb-1 transition-colors ${isUnlocked ? 'text-gray-800' : 'text-gray-500'}`}>
                                    {achievement.title}
                                </h3>

                                <p className="text-sm text-gray-500 leading-relaxed max-w-[90%]">
                                    {achievement.description}
                                </p>
                            </div>

                            {/* Status Icon Top Right */}
                            <div className="absolute top-3 right-3 text-gray-300">
                                {isUnlocked ? (
                                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: rgba(156, 163, 175, 0.3);
                    border-radius: 20px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background-color: rgba(156, 163, 175, 0.5);
                }
            `}</style>
        </div>
    );
};

export default AchievementsView;
