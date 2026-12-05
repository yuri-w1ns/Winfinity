import { useRef, useState } from 'react';
import { IconClose } from '../Icons';
import { TITLE_MAX_LENGTH, TASK_SIZES, DEFAULT_TASK_SIZE, sizeForXP, rewardXP } from '../../lib/gameRules';
import { STATS } from '../../data/stats';
import { guessFromTitle } from '../../lib/itemLogic';
import { parseQuickDate, quickDateLabel } from '../../lib/quickDate';
import Modal from '../ui/Modal';
import EmojiField from '../ui/EmojiField';
import Select from '../ui/Select';

const DEFAULT_ICONS = ['🎯', '✅', '📋', '💡', '🚀', '⭐', '🔥', '💪', '📝', '💼', '🏆', '📚', '🎓', '⚡'];


// Строгое извлечение 1 эмодзи / символа
// Дни недели для привычек: подпись и номер как в Date.getDay() (0 = вс).
const WEEKDAYS = [
  { label: 'Пн', value: 1 }, { label: 'Вт', value: 2 }, { label: 'Ср', value: 3 },
  { label: 'Чт', value: 4 }, { label: 'Пт', value: 5 }, { label: 'Сб', value: 6 },
  { label: 'Вс', value: 0 },
];
const ALL_DAYS = WEEKDAYS.map((d) => d.value);


export default function TaskModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  activeTab = 'tasks',
  folders = [],
}) {
  const isEditing = Boolean(initialData?.id);
  const defaultIcon = activeTab === 'goals' ? '🎯' : '✅';

  // Форма заполняется один раз при открытии. Модалка монтируется заново
  // на каждое открытие (см. key в MainContent), поэтому useEffect для сброса не нужен.
  const [formData, setFormData] = useState(() => ({
    title: initialData?.title || '',
    icon: initialData?.icon || defaultIcon,
    statType: initialData?.statType || 'strength',
    size: sizeForXP(initialData?.xpReward ?? 20).id,
    repeatDays: initialData?.repeatDays ?? [],
    folder: initialData?.folder ?? '',
    dueDate: initialData?.dueDate ?? '',
  }));
  // Новичку — только название, размер и повтор. Остальное спрятано в «Ещё»,
  // а иконка и характеристика угадываются по названию, пока их не тронули руками.
  const [showMore, setShowMore] = useState(isEditing);
  const [touched, setTouched] = useState(() => ({ icon: isEditing, statType: isEditing }));
  // Быстрый ввод: «завтра бег», «зарядка каждый день». Только для новой задачи:
  // при редактировании слова в названии не трогаем. Крестик в подсказке отключает разбор.
  const [quickOff, setQuickOff] = useState(isEditing || activeTab !== 'tasks');

  // Окно закрывается не мгновенно: быстрый двойной/тройной клик по «Создать»
  // успевал отправить форму несколько раз и создавал копии задачи.
  const submittedRef = useRef(false);
  if (!isOpen) return null;

  // У выполненной разовой задачи награду не меняем (иначе: выполнил на 10 XP,
  // поменял на 40, снял и снова отметил). То же правило проверяет MainContent.
  const rewardLocked = Boolean(initialData?.completed && !initialData?.repeatDays?.length);

  // Спецсимволы НЕ вырезаем: React сам экранирует текст при выводе,
  // а Supabase передаёт значения параметрами, так что инъекции здесь нет.
  // Что понял быстрый ввод. Дату и повтор, которые человек выбрал руками, не перебиваем.
  const quick = quickOff ? null : parseQuickDate(formData.title);
  const quickApplies = quick && (quick.repeatDays ? !touched.repeat : !touched.dueDate && !formData.repeatDays.length);

  const handleTitleChange = (e) => {
    const title = e.target.value;
    const guess = guessFromTitle(title);
    setFormData(prev => ({
      ...prev,
      title,
      ...(guess && !touched.icon ? { icon: guess.icon } : {}),
      ...(guess && !touched.statType ? { statType: guess.statType } : {}),
    }));
  };
  const markTouched = (key) => setTouched(prev => ({ ...prev, [key]: true }));

  const pickIcon = (icon) => {
    setTouched(prev => ({ ...prev, icon: true }));
    setFormData(prev => ({ ...prev, icon }));
  };


  const handleSubmit = (e) => {
    e.preventDefault();
    if (submittedRef.current || !formData.title.trim()) return;
    submittedRef.current = true;

    const size = TASK_SIZES.find((s) => s.id === formData.size) ?? DEFAULT_TASK_SIZE;
    // Отдаём только редактируемые поля: в initialData могут быть вычисленные
    // для экрана значения (например, «выполнено сегодня» у привычки).
    // Быстрый ввод: слова про дату убираем из названия, дату или повтор берём из них.
    const useQuick = quickApplies;
    const repeatDays = useQuick && quick.repeatDays ? quick.repeatDays : formData.repeatDays;
    const dueDate = useQuick && quick.dueDate ? quick.dueDate : formData.dueDate;
    onSave({
      id: initialData?.id,
      title: useQuick ? quick.title : formData.title.trim(),
      icon: formData.icon.trim() || defaultIcon,
      statType: formData.statType,
      xpReward: size.xp,
      statBonus: size.statBonus,
      repeatDays: repeatDays.length ? repeatDays : null,
      // У привычки своё расписание по дням недели, дата ей не нужна.
      dueDate: repeatDays.length ? null : dueDate || null,
      // Папка из формы: на телефоне перетащить задачу в папку нельзя.
      folder: folders.some((f) => f.id === formData.folder) ? formData.folder : null,
    });
    onClose();
  };

  const entityTitle = activeTab === 'goals' ? 'цель' : 'задачу';

  return (
    <Modal onClose={onClose} label="Задача" className="w-full max-w-lg max-h-[90dvh] overflow-y-auto custom-scrollbar px-5 pt-5 sm:px-7 sm:pt-7 bg-white/[0.97] rounded-3xl border border-white/95 shadow-[0_25px_70px_rgba(0,0,0,0.3)]">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-xl font-bold text-gray-800">
          {isEditing ? `Редактировать ${entityTitle}` : `Создать ${entityTitle}`}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="w-10 h-10 -mr-2 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
        >
          <IconClose className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Название */}
        <div>
          <label className="text-sm font-medium text-gray-600 block mb-2">Название</label>
          <input
            type="text"
            required
            value={formData.title}
            onChange={handleTitleChange}
            className="w-full px-4 py-3 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-400 focus:bg-white transition-all placeholder:text-gray-400"
            placeholder="Например, сделать бит"
            maxLength={TITLE_MAX_LENGTH}
            autoFocus
          />
          {quickApplies ? (
            <div className="mt-2 flex items-center gap-2 text-xs animate-fade-in">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-50 border border-brand-200/70 text-brand-700 font-medium">
                <span aria-hidden="true">{quick.repeatDays ? '🔁' : '📅'}</span>
                {quickDateLabel(quick)}
              </span>
              <span className="text-gray-500 truncate">«{quick.phrase}» уберу из названия</span>
              <button
                type="button"
                onClick={() => setQuickOff(true)}
                className="ml-auto flex-shrink-0 px-2 py-1 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                aria-label="Не распознавать дату в названии"
              >
                Не надо
              </button>
            </div>
          ) : (!isEditing && activeTab === 'tasks' && !formData.title && (
            <p className="mt-1.5 text-[11px] text-gray-500">Можно сразу с датой: «завтра бег», «отчёт в пт», «зарядка каждый день».</p>
          ))}
        </div>

        {/* Размер задачи вместо ручного ввода XP: награду нельзя накрутить */}
        <div>
          <label className="text-sm font-medium text-gray-600 block mb-2">Размер</label>
          <div role="radiogroup" aria-label="Размер" className="grid grid-cols-3 gap-2">
            {TASK_SIZES.map((size) => {
              const isSelected = formData.size === size.id;
              return (
                <button
                  key={size.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={rewardLocked}
                  onClick={() => setFormData(prev => ({ ...prev, size: size.id }))}
                  className={`p-2 sm:p-2.5 min-w-0 rounded-xl border-2 text-left transition-all disabled:cursor-not-allowed ${
                    isSelected
                      ? 'bg-brand-50 border-brand-400 shadow-sm'
                      : 'bg-gray-50 border-gray-200 hover:bg-gray-100 disabled:opacity-50'
                  }`}
                >
                  <span className="block text-xs min-[400px]:text-[13px] sm:text-sm font-semibold text-gray-800 truncate">{size.label}</span>
                  <span className="block text-[11px] text-gray-500">{size.hint}</span>
                  <span className="block mt-1 text-xs font-bold text-blue-600">
                    {rewardXP(activeTab === 'goals' ? 'goal' : 'task', size.xp)} XP <span className="text-brand-600">· +{size.statBonus}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {rewardLocked && (
            <p className="text-[11px] text-gray-500 mt-1.5">Задача уже выполнена: награду не меняем.</p>
          )}
        </div>

        {/* Повтор: превращает задачу в привычку (только для задач) */}
        {activeTab === 'tasks' && (
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-xs font-medium text-gray-600">
                🔁 Привычка
                <span className="block text-[11px] font-normal text-gray-400">
                  Отмечаешь каждый день. Пропустил — минус половина XP.
                </span>
              </span>
              <input
                type="checkbox"
                checked={formData.repeatDays.length > 0}
                onChange={(e) => { markTouched('repeat'); setFormData(prev => ({ ...prev, repeatDays: e.target.checked ? ALL_DAYS : [] })); }}
                className="w-4 h-4 accent-brand-600"
              />
            </label>
            {formData.repeatDays.length > 0 && (
              <div className="flex items-center gap-1 mt-2.5">
                {WEEKDAYS.map((day) => {
                  const active = formData.repeatDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFormData(prev => {
                        const next = active
                          ? prev.repeatDays.filter(d => d !== day.value)
                          : [...prev.repeatDays, day.value];
                        // Хотя бы один день должен остаться выбранным.
                        return next.length ? { ...prev, repeatDays: next.sort() } : prev;
                      })}
                      className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-all ${
                        active
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'bg-white text-gray-500 hover:bg-gray-100 border border-gray-200'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Дополнительно: иконка, характеристика, дата, папка */}
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 text-left transition-colors"
        >
          <span className="text-lg">{formData.icon || defaultIcon}</span>
          <span className="flex-1 min-w-0 text-xs text-gray-500 truncate">
            <span className="font-medium text-gray-700">Ещё настройки</span>
            {' · '}{STATS.find((st) => st.id === formData.statType)?.icon} {STATS.find((st) => st.id === formData.statType)?.label}
            {formData.dueDate && !formData.repeatDays.length ? ` · 📅 ${formData.dueDate.split('-').reverse().slice(0, 2).join('.')}` : ''}
          </span>
          <span className={`text-gray-400 transition-transform ${showMore ? 'rotate-180' : ''}`} aria-hidden="true">▾</span>
        </button>

        {showMore && (
          <div className="space-y-4 animate-fade-in">
          {/* Выбор иконки */}
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-2">Иконка</label>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                <EmojiField value={formData.icon} onChange={pickIcon} fallback={defaultIcon} label="Иконка задачи" />
                <p className="text-[10px] text-gray-500 text-center mt-1">Все</p>
              </div>

              <div className="flex-1 min-w-0 grid grid-cols-7 gap-1 sm:gap-1.5">
                {DEFAULT_ICONS.map((icon, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pickIcon(icon)}
                    className={`w-full aspect-square max-w-10 flex items-center justify-center text-lg sm:text-xl rounded-lg transition-all ${
                      formData.icon === icon
                        ? 'bg-brand-100 border-2 border-brand-400 scale-105 shadow-sm'
                        : 'bg-gray-100 hover:bg-gray-200 border border-transparent'
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RPG Характеристика */}
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-2">
              Какую характеристику развивает?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {STATS.map((stat) => {
                const isSelected = formData.statType === stat.id;
                return (
                  <button
                    key={stat.id}
                    type="button"
                    onClick={() => { setTouched(prev => ({ ...prev, statType: true })); setFormData(prev => ({ ...prev, statType: stat.id })); }}
                    className={`p-2.5 rounded-xl border-2 transition-all flex items-center gap-2.5 text-sm ${
                      isSelected
                        ? `${stat.chip} border-current shadow-sm scale-[1.02]`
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

          {activeTab === 'tasks' && formData.repeatDays.length === 0 && (
            <label className="flex items-center justify-between gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
              <span className="text-xs font-medium text-gray-600">
                📅 Дата
                <span className="block text-[11px] font-normal text-gray-400">
                  Необязательно. Задача появится в календаре на этот день.
                </span>
              </span>
              <input
                type="date"
                value={formData.dueDate}
                onChange={(e) => { markTouched('dueDate'); setFormData(prev => ({ ...prev, dueDate: e.target.value })); }}
                className="text-sm text-gray-700 bg-white border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:border-brand-300"
              />
            </label>
          )}

          {/* Папка */}
          {folders.length > 0 && (
            <div>
              <label htmlFor="task-folder" className="text-sm font-medium text-gray-600 block mb-2">Папка</label>
              <Select
                id="task-folder"
                value={formData.folder}
                onChange={(folder) => setFormData(prev => ({ ...prev, folder }))}
                options={[{ value: '', label: 'Без папки' }, ...folders.map((f) => ({ value: f.id, label: f.name, icon: f.icon }))]}
                className="px-4 py-3 text-base"
              />
            </div>
          )}
          </div>
        )}

        {/* Кнопки сохранения: прилипают к низу, чтобы на телефоне не листать до них */}
        <div className="sticky bottom-0 -mx-5 sm:-mx-7 px-5 sm:px-7 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-7 bg-white/95 flex items-center gap-3 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-medium text-sm rounded-xl transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            // Пустое название форма молча не сохраняла — теперь кнопка честно неактивна.
            disabled={!formData.title.trim()}
            className="flex-1 py-3 bg-brand-600 hover:bg-brand-700 text-white font-medium text-sm rounded-xl shadow-md transition-all active:scale-[0.99] disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {isEditing ? 'Сохранить изменения' : 'Создать'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
