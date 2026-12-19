import { useState } from 'react';
import { createPortal } from 'react-dom';
import { IconCheck, IconEdit, IconTrash, IconPlus } from '../Icons';
import { STATS } from '../../data/stats';
import { dueDateLabel, xpOf } from '../../lib/itemLogic';
import { TITLE_MAX_LENGTH } from '../../lib/gameRules';
import { useLiquidGlass } from '../../hooks/useLiquidGlass';
import { CARD_GLASS } from '../../lib/liquidGlass';

export default function TaskItem({
  item,
  onToggle,
  onDelete,
  onStartEdit,
  isDragged,
  isDragOver,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onAddSubtask,
  onToggleSubtask,
  onEditSubtask,
  onDeleteSubtask,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [editingSubId, setEditingSubId] = useState(null);
  const [editingSubTitle, setEditingSubTitle] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const subtasks = item.subtasks || [];
  const completedSubsCount = subtasks.filter(s => s.completed).length;
  const currentStat = STATS.find((s) => s.id === item.statType);
  const due = dueDateLabel(item);
  const xp = xpOf(item);

  const handleCreateSubtask = (e) => {
    e.preventDefault();
    if (newSubtaskTitle.trim() && onAddSubtask) {
      onAddSubtask(item.id, newSubtaskTitle.trim());
      setNewSubtaskTitle('');
      setIsAddingSubtask(false);
    }
  };

  const handleSaveEditSubtask = (subId) => {
    if (editingSubTitle.trim() && onEditSubtask) {
      onEditSubtask(item.id, subId, editingSubTitle.trim());
    }
    setEditingSubId(null);
    setEditingSubTitle('');
  };

  // Жидкое стекло: край карточки гнёт обои (только в Chrome, см. lib/liquidGlass.js).
  const glassRef = useLiquidGlass(CARD_GLASS);

  return (
    <div
      ref={glassRef}
      draggable
      onDragStart={(e) => onDragStart && onDragStart(e, item.id)}
      onDragOver={(e) => onDragOver && onDragOver(e, item.id)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop && onDrop(e, item.id)}
      onDragEnd={onDragEnd}
      className={`liquid-card group transition-all duration-300 ${
        isDragOver ? 'ring-2 ring-brand-400 scale-[1.01]' : ''
      } ${isDragged ? 'opacity-40' : ''}`}
      style={{
        background: item.completed ? 'rgb(var(--white) / 0.55)' : 'rgb(var(--white) / 0.8)',
        borderRadius: '16px',
        border: '1px solid rgb(var(--white) / 0.8)',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.05)',
        cursor: 'grab',
      }}
    >
      {/* На узком экране (до 400px) значки даты и XP переносятся на вторую строку,
          а не сжимают название в столбик по 3 буквы. */}
      <div className="flex items-center gap-2 sm:gap-3 p-3.5 sm:p-4 max-[400px]:flex-wrap max-[400px]:gap-y-1.5">
        {/* Кнопка отметки выполнения */}
        <button type="button"
          onClick={() => onToggle && onToggle(item.id)}
          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all active:scale-90 ${
            item.completed
              ? 'bg-brand-500 border-brand-500 text-white'
              : 'border-gray-300 hover:border-brand-400'
          }`}
          title={item.completed ? 'Отметить как невыполненное' : 'Отметить как выполненное'}
          aria-label={item.completed ? 'Отметить как невыполненное' : 'Отметить как выполненное'}
          aria-pressed={item.completed}
        >
          {item.completed && <IconCheck className="w-3.5 h-3.5 text-white" />}
        </button>

        {/* Иконка */}
        <span className="text-xl sm:text-2xl flex-shrink-0 select-none">
          {item.icon || '📝'}
        </span>

        {/* Заголовок */}
        <span
          className={`flex-1 text-sm sm:text-base transition-colors break-words [overflow-wrap:anywhere] min-w-0 max-[400px]:min-w-[calc(100%-4.5rem)] ${
            item.completed ? 'text-gray-400 line-through' : 'text-gray-700 font-medium'
          }`}
        >
          {item.title}
        </span>

        {/* Привычка: серия дней подряд. На компе значки повтора и даты стоят у правого края
            (sm:order-last), а кнопки по наведению появляются левее — так дата не висит посреди строки. */}
        {item.repeatDays?.length > 0 && (
          <span
            className={`text-[10px] sm:text-xs font-bold text-orange-600 bg-orange-50/90 px-1.5 py-0.5 rounded-md border border-orange-100 flex-shrink-0 sm:order-last transition-opacity ${
              // Пустой значок повтора — подсказка, видна при наведении. Серия 🔥 видна всегда.
              item.habitStreak > 0 ? '' : 'mouse:opacity-0 mouse:group-hover:opacity-100'
            }`}
            title="Привычка: повторяется по дням, серия выполнений подряд"
          >
            🔁 {item.habitStreak > 0 ? `🔥 ${item.habitStreak}` : ''}
          </span>
        )}

        {/* Дата: красная, если день прошёл, а задача не сделана */}
        {due && (
          <span
            className={`text-[10px] sm:text-xs font-semibold px-1.5 py-0.5 rounded-md border flex-shrink-0 sm:order-last transition-opacity ${
              // Просроченная дата важна — видна всегда, обычная — при наведении.
              due.overdue ? 'text-red-600 bg-red-50/90 border-red-100' : 'text-gray-600 bg-white/70 border-gray-200 mouse:opacity-0 mouse:group-hover:opacity-100'
            }`}
            title={`Дата: ${item.dueDate}`}
          >
            📅 {due.text}
          </span>
        )}

        {/* Мобильный компактный бейдж XP */}
        {xp > 0 && (
          <span className="lg:hidden text-[11px] font-bold text-blue-600 bg-blue-50/90 px-1.5 py-0.5 rounded-md border border-blue-100 flex-shrink-0">
            {xp} XP
          </span>
        )}

        {/* Десктопный RPG Бейдж */}
        {item.statType && (
          // Награда видна всегда: на компе она пряталась до наведения, и было непонятно, сколько даст дело.
          <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 bg-brand-50/80 rounded-lg border border-brand-200/60 flex-shrink-0">
            <span className="text-xs">{currentStat?.icon}</span>
            <span className="text-xs font-semibold text-brand-600">+{item.statBonus}</span>
            <span className="text-xs text-brand-300">|</span>
            <span className="text-xs font-semibold text-blue-600">{xp} XP</span>
          </div>
        )}

        {/* Телефон: вместо четырёх мелких кнопок одна «⋯» с меню */}
        <div className="sm:hidden flex-shrink-0">
          <button
            type="button"
            onClick={() => setIsMenuOpen((v) => !v)}
            aria-label="Действия с задачей"
            aria-expanded={isMenuOpen}
            className="w-10 h-10 -my-2 -mr-1.5 flex items-center justify-center text-gray-400 active:bg-gray-100/70 rounded-xl text-xl leading-none"
          >
            ⋯
          </button>
          {/* Меню — шторкой снизу через портал: внутри списка его обрезала бы прокрутка */}
          {isMenuOpen && createPortal(
            <div className="fixed inset-0 z-[9999] flex items-end bg-black/40 animate-fade-in" onClick={() => setIsMenuOpen(false)}>
              <div
                className="w-full bg-white rounded-t-3xl shadow-2xl px-4 pt-3 text-base"
                style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-300" />
                <p className="px-2 pb-2 text-sm text-gray-500 truncate">{item.icon} {item.title}</p>
                {!item.completed && (
                  <button
                    type="button"
                    onClick={() => { setIsMenuOpen(false); setIsAddingSubtask(true); setIsCollapsed(false); }}
                    className="w-full flex items-center gap-3 px-3 min-h-12 rounded-xl text-left text-gray-700 active:bg-gray-50"
                  >
                    <IconPlus className="w-5 h-5 text-brand-500" /> Добавить подзадачу
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { setIsMenuOpen(false); onStartEdit && onStartEdit(item); }}
                  className="w-full flex items-center gap-3 px-3 min-h-12 rounded-xl text-left text-gray-700 active:bg-gray-50"
                >
                  <IconEdit className="w-5 h-5 text-brand-600" /> Изменить, перенести в папку
                </button>
                <button
                  type="button"
                  onClick={() => { setIsMenuOpen(false); onDelete && onDelete(item.id); }}
                  className="w-full flex items-center gap-3 px-3 min-h-12 rounded-xl text-left text-red-600 active:bg-red-50"
                >
                  <IconTrash className="w-5 h-5" /> Удалить
                </button>
              </div>
            </div>,
            document.body
          )}
        </div>

        {/* Кнопки действий: с мышью появляются по наведению, без мыши видны всегда */}
        <div className="hidden sm:flex items-center gap-1 mouse:opacity-0 mouse:group-hover:opacity-100 mouse:group-focus-within:opacity-100 transition-opacity flex-shrink-0">
          {/* Кнопка подзадач */}
          {subtasks.length > 0 && (
            <button type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100/70 rounded-lg transition-all active:scale-95"
              title={isCollapsed ? 'Развернуть подзадачи' : 'Свернуть подзадачи'}
            >
              <svg
                className={`w-4 h-4 transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          )}

          {!item.completed && (
            <button type="button"
              onClick={() => {
                setIsAddingSubtask(true);
                setIsCollapsed(false);
              }}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-brand-500 hover:bg-cyan-50/70 rounded-lg transition-all active:scale-95"
              title="Добавить подзадачу"
            >
              <IconPlus className="w-4 h-4" />
            </button>
          )}

          <button type="button"
            onClick={() => onStartEdit && onStartEdit(item)}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-brand-600 hover:bg-brand-50/70 rounded-lg transition-all active:scale-95"
            title="Редактировать"
          >
            <IconEdit className="w-4 h-4" />
          </button>

          <button type="button"
            onClick={() => onDelete && onDelete(item.id)}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50/70 rounded-lg transition-all active:scale-95"
            title="Удалить"
          >
            <IconTrash className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Список подзадач */}
      {(subtasks.length > 0 || isAddingSubtask) && (
        <div className="px-3 pb-3 sm:px-4 sm:pb-4 sm:pl-9" onMouseDown={(e) => e.stopPropagation()}>
          {subtasks.length > 0 && (
            <>
              {/* Прогресс подзадач */}
              <button type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="w-full flex items-center gap-2 mb-2 group/prog"
                title={isCollapsed ? 'Развернуть' : 'Свернуть'}
              >
                <div className="flex-1 h-1.5 bg-gray-200/70 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-500 rounded-full transition-all duration-300"
                    style={{ width: `${(completedSubsCount / subtasks.length) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-gray-500 tabular-nums">
                  {completedSubsCount}/{subtasks.length}
                </span>
              </button>

              {/* Список подзадач: сворачивается плавно (анимация высоты) */}
              <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${isCollapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}>
                <div className="space-y-1 overflow-hidden min-h-0" inert={isCollapsed ? true : undefined}>
                  {subtasks.map(sub => {
                    const isEditing = editingSubId === sub.id;

                    return (
                      <div
                        key={sub.id}
                        className="group/sub flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/60 transition-colors"
                      >
                        <button type="button"
                          onClick={() => onToggleSubtask && onToggleSubtask(item.id, sub.id)}
                          className={`w-5 h-5 sm:w-4 sm:h-4 rounded-md border flex items-center justify-center flex-shrink-0 transition-all ${
                            sub.completed
                              ? 'bg-brand-500 border-brand-500 text-white'
                              : 'border-gray-300 hover:border-brand-500'
                          }`}
                        >
                          {sub.completed && <IconCheck className="w-2.5 h-2.5" />}
                        </button>

                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-1">
                            <input
                              type="text"
                              value={editingSubTitle}
                              maxLength={TITLE_MAX_LENGTH}
                              onChange={(e) => setEditingSubTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEditSubtask(sub.id);
                                if (e.key === 'Escape') setEditingSubId(null);
                              }}
                              className="flex-1 min-w-0 text-base sm:text-sm bg-white border border-brand-200 rounded px-2 py-0.5 outline-none focus:border-brand-400"
                              autoFocus
                            />
                            <button type="button"
                              onClick={() => handleSaveEditSubtask(sub.id)}
                              className="text-xs text-brand-600 hover:underline px-1"
                            >
                              ОК
                            </button>
                            <button type="button"
                              onClick={() => setEditingSubId(null)}
                              className="text-xs text-gray-500 hover:underline px-1"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <>
                            <span
                              className={`flex-1 min-w-0 break-words text-sm ${
                                sub.completed ? 'text-gray-400 line-through' : 'text-gray-600'
                              }`}
                            >
                              {sub.title}
                            </span>
                            <div className="flex items-center gap-1 mouse:opacity-0 mouse:group-hover/sub:opacity-100 transition-opacity">
                              <button type="button"
                                onClick={() => {
                                  setEditingSubId(sub.id);
                                  setEditingSubTitle(sub.title);
                                }}
                                className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-brand-600 rounded"
                                title="Редактировать"
                              >
                                <IconEdit className="w-3 h-3" />
                              </button>
                              <button type="button"
                                onClick={() => onDeleteSubtask && onDeleteSubtask(item.id, sub.id)}
                                className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-red-500 rounded"
                                title="Удалить"
                              >
                                <IconTrash className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Форма добавления новой подзадачи */}
          {isAddingSubtask && (
            <form onSubmit={handleCreateSubtask} className="flex items-center gap-2 mt-2">
              <input
                type="text"
                placeholder="Новая подзадача..."
                value={newSubtaskTitle}
                maxLength={TITLE_MAX_LENGTH}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setIsAddingSubtask(false);
                }}
                className="flex-1 min-w-0 text-base sm:text-sm bg-white/80 border border-gray-300 rounded-lg px-3 py-1.5 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30 transition-all"
                autoFocus
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
              >
                Добавить
              </button>
              <button
                type="button"
                onClick={() => setIsAddingSubtask(false)}
                className="px-2 py-1.5 text-xs text-gray-500 hover:text-gray-600 transition-colors"
              >
                Отмена
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
