import React, { useState, useEffect } from 'react';

const DEFAULT_ICONS = ['🎯', '✅', '📋', '💡', '🚀', '⭐', '🔥', '💪', '📝', '💼', '🏆', '📚', '🎓', '⚡'];

export default function TaskModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  activeTab = 'tasks',
  statTypes = [],
}) {
  const isEditing = Boolean(initialData?.id);

  const defaultIcon = activeTab === 'goals' ? '🎯' : activeTab === 'tasks' ? '✅' : '📋';

  const [formData, setFormData] = useState({
    title: '',
    icon: defaultIcon,
    statType: 'strength',
    statBonus: 3,
    xpReward: 15,
  });

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData({
          title: initialData.title || '',
          icon: initialData.icon || defaultIcon,
          statType: initialData.statType || 'strength',
          statBonus: initialData.statBonus ?? 3,
          xpReward: initialData.xpReward ?? 15,
        });
      } else {
        setFormData({
          title: '',
          icon: defaultIcon,
          statType: 'strength',
          statBonus: 3,
          xpReward: 15,
        });
      }
    }
  }, [isOpen, initialData, defaultIcon]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    onSave({
      ...initialData,
      title: formData.title.trim(),
      icon: formData.icon.trim() || defaultIcon,
      statType: formData.statType,
      statBonus: Number(formData.statBonus) || 1,
      xpReward: Number(formData.xpReward) || 10,
    });
    onClose();
  };

  const entityTitle = activeTab === 'goals' ? 'цель' : activeTab === 'tasks' ? 'задачу' : 'план';

  return (
    <div
      className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-6"
      onClick={onClose}
      style={{ animation: 'modalFadeIn 0.25s ease-out' }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto custom-scrollbar"
        style={{
          background: 'rgba(255, 255, 255, 0.96)',
          borderRadius: '24px',
          border: '1px solid rgba(255, 255, 255, 0.9)',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.25)',
          padding: '28px',
          animation: 'modalSlideIn 0.25s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-xl font-bold text-gray-800">
            {isEditing ? `Редактировать ${entityTitle}` : `Создать ${entityTitle}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Выбор иконки */}
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-2">Иконка</label>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                <input
                  type="text"
                  value={formData.icon}
                  onChange={(e) => setFormData({ ...formData, icon: e.target.value.slice(0, 4) })}
                  placeholder="😀"
                  className="w-14 h-14 text-2xl text-center bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200 transition-all"
                  title="Свой символ или эмодзи"
                />
                <p className="text-[10px] text-gray-400 text-center mt-1">Своя</p>
              </div>

              <div className="flex-1 grid grid-cols-7 gap-1.5">
                {DEFAULT_ICONS.map((icon, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setFormData({ ...formData, icon })}
                    className={`w-10 h-10 flex items-center justify-center text-xl rounded-lg transition-all ${
                      formData.icon === icon
                        ? 'bg-purple-100 border-2 border-purple-400 scale-105 shadow-sm'
                        : 'bg-gray-100 hover:bg-gray-200 border border-transparent'
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Название */}
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-2">Название</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-3 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-purple-400 focus:bg-white transition-all placeholder:text-gray-400"
              placeholder="Введите название..."
              autoFocus
            />
          </div>

          {/* RPG Характеристика */}
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-2">
              Какую характеристику развивает?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {statTypes.map((stat) => {
                const isSelected = formData.statType === stat.id;
                return (
                  <button
                    key={stat.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, statType: stat.id })}
                    className={`p-2.5 rounded-xl border-2 transition-all flex items-center gap-2.5 text-sm ${
                      isSelected
                        ? `${stat.color} border-current shadow-sm scale-[1.02]`
                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <span className="text-xl">{stat.icon}</span>
                    <span className="font-medium">{stat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Бонус и награда XP */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
              <label className="text-xs font-medium text-gray-500 block mb-1">
                Бонус характеристики
              </label>
              <div className="flex items-center gap-2">
                {[1, 3, 5].map((bonus) => (
                  <button
                    key={bonus}
                    type="button"
                    onClick={() => setFormData({ ...formData, statBonus: bonus })}
                    className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-all ${
                      formData.statBonus === bonus
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    +{bonus}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
              <label className="text-xs font-medium text-gray-500 block mb-1">
                Опыт (XP)
              </label>
              <div className="flex items-center gap-2">
                {[10, 20, 35].map((xp) => (
                  <button
                    key={xp}
                    type="button"
                    onClick={() => setFormData({ ...formData, xpReward: xp })}
                    className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-all ${
                      formData.xpReward === xp
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    {xp} XP
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Кнопки сохранения */}
          <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-medium text-sm rounded-xl transition-colors"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-medium text-sm rounded-xl shadow-md transition-all active:scale-[0.99]"
            >
              {isEditing ? 'Сохранить изменения' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
