import { useState } from 'react';
import { IconCheck, IconTrash } from '../Icons';
import Modal from '../ui/Modal';

// Состояние (поиск, сколько показано) живёт во внутреннем компоненте: он
// размонтируется при закрытии, и окно открывается чистым, а не с прошлым поиском.
export default function ArchiveModal({ isOpen, ...props }) {
  if (!isOpen) return null;
  return <ArchiveModalContent {...props} />;
}

function ArchiveModalContent({
  onClose,
  items = [],
  activeTabLabel = 'Задачи',
  onToggleTask,
  onDeleteTask,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [displayCount, setDisplayCount] = useState(20);

  const completedItems = items.filter(item => item.completed);
  const filteredCompleted = completedItems.filter(item =>
    String(item.title ?? '').toLowerCase().includes(searchQuery.toLowerCase())
  );
  const visibleItems = filteredCompleted.slice(0, displayCount);

  return (
    <Modal onClose={onClose} label="Выполненные" className="w-full max-w-2xl max-h-[85dvh] flex flex-col overflow-hidden bg-white/95 rounded-3xl border border-white/90 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-gray-200/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-xl transition-all text-gray-500 hover:text-brand-600 flex items-center gap-1.5"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span className="font-medium text-sm">Назад</span>
          </button>

          <h2 className="text-xl font-bold text-gray-800">
            Архив: {activeTabLabel}
          </h2>
        </div>

        <div className="px-3 py-1 bg-brand-100 text-brand-700 rounded-full text-xs font-bold">
          {completedItems.length} завершено
        </div>
      </div>

      {/* Поиск в архиве */}
      <div className="px-6 pt-4">
        <input
          type="text"
          placeholder="Поиск по архиву..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-4 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-brand-400 focus:bg-white transition-all placeholder:text-gray-400"
        />
      </div>

      {/* Список завершенных */}
      <div className="flex-1 overflow-y-auto p-6 space-y-3 custom-scrollbar">
        {visibleItems.length === 0 ? (
          <div className="text-center py-12 text-gray-500 text-sm">
            {searchQuery ? 'Ничего не найдено' : 'В архиве пока нет завершенных элементов'}
          </div>
        ) : (
          visibleItems.map((item) => (
            <div
              key={item.id}
              className="group p-4 rounded-2xl border border-gray-200/60 hover:shadow-sm transition-all"
              style={{ background: 'rgb(var(--white) / 0.7)' }}
            >
              <div className="flex items-center gap-3">
                <button type="button"
                  onClick={() => onToggleTask && onToggleTask(item.id)}
                  className="w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center flex-shrink-0 hover:opacity-80 transition-opacity"
                  title="Вернуть в активные"
                >
                  <IconCheck className="w-3 h-3 text-white" />
                </button>

                <span className="text-2xl flex-shrink-0 opacity-60 select-none">
                  {item.icon || '📝'}
                </span>

                <span className="flex-1 text-base text-gray-400 line-through">
                  {item.title}
                </span>

                <span className="text-xs text-gray-500 font-medium tabular-nums">
                  {item.completedAt ? new Date(item.completedAt).toLocaleDateString('ru-RU') : ''}
                </span>

                <div className="flex items-center gap-1 mouse:opacity-0 mouse:group-hover:opacity-100 transition-opacity">
                  <button type="button"
                    onClick={() => onDeleteTask && onDeleteTask(item.id)}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                    title="Удалить навсегда"
                  >
                    <IconTrash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}

        {filteredCompleted.length > displayCount && (
          <div className="pt-2 flex justify-center">
            <button type="button"
              onClick={() => setDisplayCount(prev => prev + 20)}
              className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium text-xs rounded-xl transition-all flex items-center gap-2"
            >
              <span>Показать ещё (осталось {filteredCompleted.length - displayCount})</span>
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
