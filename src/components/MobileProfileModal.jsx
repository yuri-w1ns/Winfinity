import React from 'react';
import { createPortal } from 'react-dom';
import {
  IconHealth,
  IconStrength,
  IconMind,
  IconSuccess,
  IconClose,
  IconSettings
} from './Icons';

const getInitials = (name) => {
  if (!name || typeof name !== 'string') return 'W';
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed[0].toUpperCase() : 'W';
};

export default function MobileProfileModal({
  isOpen,
  onClose,
  userStats,
  userAvatar,
  onOpenSettings,
  onSignOut,
}) {
  if (!isOpen) return null;

  const characterStats = {
    health: {
      current: userStats?.health?.current || 0,
      max: userStats?.health?.max || 100,
      label: 'Здоровье',
      icon: <IconHealth className="w-4 h-4" />,
      color: 'from-red-400 to-red-600',
    },
    strength: {
      current: userStats?.strength?.current || 0,
      max: userStats?.strength?.max || 100,
      label: 'Сила',
      icon: <IconStrength className="w-4 h-4" />,
      color: 'from-orange-400 to-orange-600',
    },
    mind: {
      current: userStats?.mind?.current || 0,
      max: userStats?.mind?.max || 100,
      label: 'Разум',
      icon: <IconMind className="w-4 h-4" />,
      color: 'from-purple-400 to-purple-600',
    },
    success: {
      current: userStats?.success?.current || 0,
      max: userStats?.success?.max || 100,
      label: 'Успех',
      icon: <IconSuccess className="w-4 h-4" />,
      color: 'from-yellow-400 to-yellow-600',
    },
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-md flex items-end sm:items-center justify-center animate-fade-in p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white/95 backdrop-blur-2xl rounded-t-[32px] sm:rounded-3xl p-6 shadow-2xl border border-white/60 max-h-[88vh] overflow-y-auto custom-scrollbar animate-slide-up"
        onClick={(e) => e.stopPropagation()}
        style={{
          paddingBottom: 'max(24px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Pull Indicator on Mobile */}
        <div className="w-12 h-1.5 bg-gray-300/80 rounded-full mx-auto mb-4 sm:hidden" />

        {/* Header with Close */}
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            Профиль героя
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100/80 hover:bg-gray-200 flex items-center justify-center text-gray-500 transition-colors"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar & Level */}
        <div className="flex flex-col items-center mb-6">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center border-4 border-white shadow-xl overflow-hidden">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={userStats?.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-3xl font-extrabold text-white">
                  {getInitials(userStats?.name)}
                </span>
              )}
            </div>
            {/* Level Badge */}
            <div className="absolute -bottom-2 -right-1 bg-gradient-to-b from-amber-400 to-amber-500 text-white font-extrabold w-10 h-10 rounded-full shadow-lg border-2 border-white flex flex-col items-center justify-center">
              <span className="text-[9px] leading-none">LVL</span>
              <span className="text-xs leading-none">{userStats?.level || 1}</span>
            </div>
          </div>

          <h3 className="text-xl font-bold text-gray-800 mt-3">{userStats?.name || 'Пользователь'}</h3>
          <span className="text-xs text-purple-600 font-semibold px-2.5 py-0.5 bg-purple-50 rounded-full border border-purple-200/60 mt-1">
            {userStats?.title || 'Новичок'}
          </span>
        </div>

        {/* Character RPG Stats */}
        <div className="mb-6 p-4 rounded-2xl bg-gray-50/80 border border-gray-200/60">
          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
            ⚔️ Характеристики
          </h4>
          <div className="space-y-3">
            {Object.entries(characterStats).map(([key, stat]) => (
              <div key={key}>
                <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span>{stat.icon}</span>
                    <span>{stat.label}</span>
                  </span>
                  <span className="font-bold text-gray-700">
                    {stat.current}/{stat.max}
                  </span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${stat.color} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.min(100, (stat.current / stat.max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Progress Stats */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200/60 text-center">
            <span className="text-xs text-gray-500 block mb-1">Завершено сегодня</span>
            <span className="text-lg font-extrabold text-emerald-700">
              {userStats?.completedToday || 0}/{userStats?.totalToday || 0}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/60 text-center">
            <span className="text-xs text-gray-500 block mb-1">Серия дней</span>
            <span className="text-lg font-extrabold text-amber-700 flex items-center justify-center gap-1">
              🔥 {userStats?.streakDays || 1} дн.
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onOpenSettings) onOpenSettings();
            }}
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 shadow-sm font-semibold text-gray-700 text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <IconSettings className="w-4 h-4 text-gray-500" />
            Настройки и оформление
          </button>

          {onSignOut && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="w-full py-2.5 px-4 rounded-xl text-red-600 hover:bg-red-50 text-xs font-medium transition-colors"
            >
              Выйти из аккаунта
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
