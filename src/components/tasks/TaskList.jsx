import TaskItem from './TaskItem';
import { useLiquidGlass } from '../../hooks/useLiquidGlass';
import { CARD_GLASS } from '../../lib/liquidGlass';

// Блок со стеклом. Отдельный компонент, потому что пустой экран появляется и
// исчезает: хук должен подключаться и отключаться вместе с ним.
function GlassBlock({ children, ...props }) {
  const ref = useLiquidGlass(CARD_GLASS);
  return <div ref={ref} {...props}>{children}</div>;
}

// Готовые первые дела для пустого экрана: новичку не нужно придумывать, с чего начать.
const STARTERS = {
  tasks: [
    { title: 'Выпить 2 литра воды', icon: '💧', statType: 'health' },
    { title: 'Прогулка 30 минут', icon: '🚶', statType: 'health' },
    { title: 'Тренировка 30 минут', icon: '🏋️', statType: 'strength' },
    { title: 'Почитать 20 минут', icon: '📚', statType: 'mind' },
  ],
  goals: [
    // «Большая» = 40 XP и +4 к характеристике (TASK_SIZES); без statBonus цель получала +2.
    { title: 'Прочитать 5 книг', icon: '📚', statType: 'mind', xpReward: 40, statBonus: 4 },
    { title: 'Пробежать 5 км без остановки', icon: '🏃', statType: 'strength', xpReward: 40, statBonus: 4 },
    { title: 'Отложить первую подушку денег', icon: '💰', statType: 'success', xpReward: 40, statBonus: 4 },
  ],
};

export default function TaskList({
  items = [],
  loading = false,
  activeTab = 'tasks',
  draggedItemId,
  dragOverItemId,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onToggleTask,
  onDeleteTask,
  onStartEdit,
  onAddSubtask,
  onToggleSubtask,
  onEditSubtask,
  onDeleteSubtask,
  onOpenArchive,
  onQuickAdd,
  searching = false,
  onClearSearch,
}) {
  const activeItems = items.filter(item => !item.completed);
  const completedItems = items.filter(item => item.completed);
  // 5 последних завершённых; при поиске — все совпадения, иначе 6-е терялось.
  const completedToDisplay = searching ? completedItems : completedItems.slice(0, 5);
  // Привычки в архив не попадают: завтра они снова активны.
  const isArchivable = (item) => !item.repeatDays?.length;
  const archivedCount = completedItems.filter(isArchivable).length;
  // Кнопка архива нужна, только если часть завершённых не влезла в список выше.
  const hiddenArchived = archivedCount - completedToDisplay.filter(isArchivable).length;

  const emptyIcon = activeTab === 'goals' ? '🎯' : '✅';
  const emptyLabel = activeTab === 'goals' ? 'Нет целей' : 'Нет задач';

  // Данные ещё грузятся — показываем «скелет» карточек, а не «Нет задач»,
  // иначе после перезагрузки на секунду мелькает пустой экран.
  if (loading) {
    return (
      <div className="space-y-3 pb-8" role="status" aria-label="Загрузка задач">
        {[72, 56, 64, 48].map((w, i) => (
          <div
            key={i}
            className="flex items-center gap-3 p-4 rounded-2xl border border-white/80"
            style={{ background: 'rgb(var(--white) / 0.6)' }}
          >
            <span className="w-5 h-5 rounded-full skeleton flex-shrink-0" />
            <span className="w-7 h-7 rounded-lg skeleton flex-shrink-0" />
            <span className="h-3.5 rounded-full skeleton" style={{ width: `${w}%` }} />
            <span className="ml-auto w-10 h-3 rounded-full skeleton flex-shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  // Поиск ничего не нашёл: раньше тут было «Нет задач. Нажми «+» или начни с готового:»
  // с обрывом на двоеточии — будто задач нет вообще.
  if (items.length === 0 && searching) {
    return (
      <div className="flex flex-col items-center justify-center py-16 animate-fade-in rounded-3xl border" style={{ background: 'rgb(var(--white) / 0.45)', borderColor: 'rgb(var(--white) / 0.8)' }}>
        <div className="text-5xl mb-3 select-none" aria-hidden="true">🔍</div>
        <p className="text-gray-600 font-medium text-base">Ничего не найдено</p>
        {onClearSearch && (
          <button type="button" onClick={onClearSearch} className="mt-3 px-4 py-2 rounded-xl text-sm font-medium text-brand-700 bg-white/70 hover:bg-white border border-white">
            Сбросить поиск
          </button>
        )}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <GlassBlock
        className="liquid-card flex flex-col items-center justify-center py-20 animate-fade-in"
        style={{
          background: 'rgb(var(--white) / 0.45)',
          backdropFilter: 'blur(10px)',
          borderRadius: '24px',
          border: '1px solid rgb(var(--white) / 0.8)',
        }}
      >
        <div className="text-6xl mb-4 select-none">{emptyIcon}</div>
        <p className="text-gray-500 font-medium text-base">{emptyLabel}</p>
        <p className="text-gray-500 text-xs mt-1">{onQuickAdd ? 'Нажми «+» внизу или начни с готового:' : 'Нажми «+» внизу, чтобы добавить.'}</p>
        {onQuickAdd && (
          <div className="mt-4 flex flex-wrap justify-center gap-2 px-4">
            {(STARTERS[activeTab] || STARTERS.tasks).map((s) => (
              <button
                key={s.title}
                type="button"
                onClick={() => onQuickAdd(s)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-gray-700 bg-white/70 hover:bg-white border border-white shadow-xs transition-all active:scale-95"
              >
                <span>{s.icon}</span>{s.title}
              </button>
            ))}
          </div>
        )}
      </GlassBlock>
    );
  }

  return (
    <div className="space-y-3 pb-8">
      {/* Активные задачи */}
      {activeItems.map((item) => (
        <TaskItem
          key={item.id}
          item={item}
          onToggle={onToggleTask}
          onDelete={onDeleteTask}
          onStartEdit={onStartEdit}
          isDragged={draggedItemId === item.id}
          isDragOver={dragOverItemId === item.id}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onDragEnd={onDragEnd}
          onAddSubtask={onAddSubtask}
          onToggleSubtask={onToggleSubtask}
          onEditSubtask={onEditSubtask}
          onDeleteSubtask={onDeleteSubtask}
        />
      ))}

      {/* Разделитель и завершенные задачи */}
      {completedToDisplay.length > 0 && (
        <>
          <div className="flex items-center gap-4 py-4 px-2 opacity-60">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-gray-400 to-gray-400" />
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-widest">
              Завершённые
            </span>
            <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-gray-400 to-gray-400" />
          </div>

          {completedToDisplay.map((item) => (
            <TaskItem
              key={item.id}
              item={item}
              onToggle={onToggleTask}
              onDelete={onDeleteTask}
              onStartEdit={onStartEdit}
              isDragged={draggedItemId === item.id}
              isDragOver={dragOverItemId === item.id}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onDragEnd={onDragEnd}
              onAddSubtask={onAddSubtask}
              onToggleSubtask={onToggleSubtask}
              onEditSubtask={onEditSubtask}
              onDeleteSubtask={onDeleteSubtask}
            />
          ))}

          {/* Кнопка Архива */}
          {hiddenArchived > 0 && (
            <div className="flex justify-center pt-4">
              <button type="button"
                onClick={onOpenArchive}
                className="group flex items-center gap-3 px-6 py-3 bg-white/50 hover:bg-white/80 border border-brand-200/60 hover:border-brand-300 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition-colors">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                  </svg>
                </div>
                <div className="text-left">
                  <span className="block text-sm font-semibold text-gray-700 group-hover:text-brand-700 transition-colors">
                    Архив завершённых
                  </span>
                  <span className="block text-xs text-gray-500 group-hover:text-brand-500/80 transition-colors">
                    Посмотреть все ({archivedCount})
                  </span>
                </div>
                <svg className="w-5 h-5 text-gray-400 group-hover:text-brand-500 group-hover:translate-x-1 transition-all ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
