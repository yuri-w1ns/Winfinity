import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { IconClose } from '../Icons';
import { clampXP, clampStatBonus, XP_MIN, XP_MAX, STAT_BONUS_MIN, STAT_BONUS_MAX } from '../../lib/gameRules';

const DEFAULT_ICONS = ['🎯', '✅', '📋', '💡', '🚀', '⭐', '🔥', '💪', '📝', '💼', '🏆', '📚', '🎓', '⚡'];

// Запрещенные спецсимволы для безопасности от инъекций и спец. вставок
const FORBIDDEN_CHARS_REGEX = /[<>'";\\`{}$]/g;

// Строгое извлечение 1 эмодзи / символа
const extractSingleEmoji = (text) => {
  if (!text) return '';
  try {
    const segmenter = new Intl.Segmenter();
    const segments = Array.from(segmenter.segment(text.trim()));
    return segments[0]?.segment || '';
  } catch {
    return Array.from(text.trim())[0] || '';
  }
};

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

  const [charWarning, setCharWarning] = useState(false);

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
      setCharWarning(false);
    }
  }, [isOpen, initialData, defaultIcon]);

  if (!isOpen) return null;

  const handleTitleChange = (e) => {
    const raw = e.target.value;
    if (FORBIDDEN_CHARS_REGEX.test(raw)) {
      setCharWarning(true);
      setTimeout(() => setCharWarning(false), 2500);
      const sanitized = raw.replace(FORBIDDEN_CHARS_REGEX, '');
      setFormData(prev => ({ ...prev, title: sanitized }));
    } else {
      setFormData(prev => ({ ...prev, title: raw }));
    }
  };

  const handleCustomIconChange = (e) => {
    const emoji = extractSingleEmoji(e.target.value);
    setFormData(prev => ({ ...prev, icon: emoji }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    onSave({
      ...initialData,
      title: formData.title.trim(),
      icon: formData.icon.trim() || defaultIcon,
      statType: formData.statType,
      statBonus: clampStatBonus(formData.statBonus),
      xpReward: clampXP(formData.xpReward),
    });
    onClose();
  };

  const entityTitle = activeTab === 'goals' ? 'цель' : activeTab === 'tasks' ? 'задачу' : 'план';

  return createPortal(
    <div
      className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[9999] p-4 sm:p-6"
      onClick={onClose}
      style={{ animation: 'modalFadeIn 0.25s ease-out' }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto custom-scrollbar"
        style={{
          background: 'rgba(255, 255, 255, 0.97)',
          borderRadius: '24px',
          border: '1px solid rgba(255, 255, 255, 0.95)',
          boxShadow: '0 25px 70px rgba(0, 0, 0, 0.3)',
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
            <IconClose className="w-5 h-5" />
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
                  onChange={handleCustomIconChange}
                  onFocus={(e) => e.target.select()}
                  placeholder="😀"
                  className="w-14 h-14 text-2xl text-center bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200 transition-all cursor-pointer hover:bg-white"
                  title="Нажмите чтобы заменить на свой эмодзи (ровно 1 символ)"
                />
                <p className="text-[10px] text-gray-400 text-center mt-1">Своя</p>
              </div>

              <div className="flex-1 grid grid-cols-7 gap-1.5">
                {DEFAULT_ICONS.map((icon, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, icon }))}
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

          {/* Название со встроенной защитой от спецсимволов */}
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-2">Название</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={handleTitleChange}
              className="w-full px-4 py-3 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-purple-400 focus:bg-white transition-all placeholder:text-gray-400"
              placeholder="Введите название..."
              autoFocus
            />
            {charWarning && (
              <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 mt-2 animate-fade-in shadow-sm">
                <span>⚠️</span>
                <span>Специальные символы (&lt; &gt; &apos; &quot; ; \ ` &#123; &#125; $) исключены для безопасности</span>
              </div>
            )}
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
                    onClick={() => setFormData(prev => ({ ...prev, statType: stat.id }))}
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

          {/* Бонус и награда XP с возможностью прямого ввода числа */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-gray-600">
                  Бонус характеристики
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-purple-600">+</span>
                  <input
                    type="number"
                    min={STAT_BONUS_MIN}
                    max={STAT_BONUS_MAX}
                    value={formData.statBonus}
                    onChange={(e) => setFormData(prev => ({ ...prev, statBonus: clampStatBonus(e.target.value) }))}
                    className="w-14 px-1.5 py-0.5 text-center text-xs font-bold bg-white border border-gray-300 rounded-md focus:outline-none focus:border-purple-500 text-purple-700"
                    title="Введите любое значение бонуса"
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 3, 5, 10].map((bonus) => (
                  <button
                    key={bonus}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, statBonus: bonus }))}
                    className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-all ${
                      Number(formData.statBonus) === bonus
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-gray-600">
                  Опыт (XP)
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={XP_MIN}
                    max={XP_MAX}
                    step="1"
                    value={formData.xpReward}
                    onChange={(e) => setFormData(prev => ({ ...prev, xpReward: clampXP(e.target.value) }))}
                    className="w-16 px-1.5 py-0.5 text-center text-xs font-bold bg-white border border-gray-300 rounded-md focus:outline-none focus:border-blue-500 text-blue-700"
                    title="Введите любое значение опыта"
                  />
                  <span className="text-[10px] text-gray-400 font-semibold">XP</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {[10, 20, 35, 50].map((xp) => (
                  <button
                    key={xp}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, xpReward: xp }))}
                    className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-all ${
                      Number(formData.xpReward) === xp
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    {xp}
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
    </div>,
    document.body
  );
}
