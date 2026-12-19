import { useState, useMemo } from 'react';
import { createItem, applyItemEdit } from '../lib/itemLogic';
import TaskTabs from './tasks/TaskTabs';
import TaskList from './tasks/TaskList';
import { showToast } from '../lib/toast';
import TaskModal from './tasks/TaskModal';
import ArchiveModal from './tasks/ArchiveModal';
import TaskSearchBar from './tasks/TaskSearchBar';
import DailyQuests from './tasks/DailyQuests';
import DuoQuestCard from './tasks/DuoQuestCard';
import { useAppStore } from '../store/useAppStore';
import { withTodayState, habitStreak } from '../lib/completions';
import { isHabit } from '../lib/gameRules';

const TABS = [
  { id: 'goals', label: 'Цели' },
  { id: 'tasks', label: 'Задачи' },
];

export default function MainContent({
  tasks = [],
  setTasks,
  goals = [],
  setGoals,
  onDragStart,
  onDragEnd,
  onToggleTask,
  onAddSubtask,
  onToggleSubtask,
  onEditSubtask,
  onDeleteSubtask
}) {
  const [activeTab, setActiveTab] = useState('tasks');
  const [searchQuery, setSearchQuery] = useState('');

  // Состояние модалок
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);

  // Drag & Drop
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dragOverItemId, setDragOverItemId] = useState(null);


  // Выбор активной коллекции и сеттера
  const currentCollection = useMemo(() => {
    switch (activeTab) {
      case 'goals': return { items: goals, setItems: setGoals, type: 'goal' };
      default: return { items: tasks, setItems: setTasks, type: 'task' };
    }
  }, [activeTab, tasks, goals, setTasks, setGoals]);

  // Журнал выполнений: у привычки «выполнено» = отмечена сегодня, плюс её серия.
  const completions = useAppStore((s) => s.completions);
  const folders = useAppStore((s) => s.folders);
  // Пока хранилище не загрузило данные пользователя — вместо списка показываем скелетон.
  const dataLoading = useAppStore((s) => s.loading || !s.user);
  const viewItems = useMemo(
    () => currentCollection.items.map((item) => {
      if (!isHabit(item)) return item;
      return { ...withTodayState(item, completions), habitStreak: habitStreak(item, completions) };
    }),
    [currentCollection.items, completions]
  );

  // Сортировка: невыполненные в начале, выполненные в конце
  const sortedItems = useMemo(() => {
    return [...viewItems].sort((a, b) => {
      if (a.completed === b.completed) {
        return (a.order || 0) - (b.order || 0);
      }
      return a.completed ? 1 : -1;
    });
  }, [viewItems]);

  // Фильтрация по поисковому запросу
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return sortedItems;
    const q = searchQuery.toLowerCase();
    return sortedItems.filter(item => item.title.toLowerCase().includes(q));
  }, [sortedItems, searchQuery]);

  // Количество активных элементов для бейджей на табах
  const tabCounts = useMemo(() => ({
    goals: goals.filter(g => !g.completed).length,
    tasks: tasks.filter(t => !withTodayState(t, completions).completed).length,
  }), [goals, tasks, completions]);


  // Удаление задачи
  // Удаляем сразу, но 5 секунд можно передумать: тост «Отменить» вернёт задачу на место.
  const handleDelete = (itemId) => {
    const { items, setItems } = currentCollection;
    const index = items.findIndex((item) => item.id === itemId);
    if (index === -1) return;
    const removed = items[index];
    setItems(prev => prev.filter(item => item.id !== itemId));
    showToast({
      message: removed.type === 'goal' ? 'Цель удалена' : 'Задача удалена',
      actionText: 'Отменить',
      onAction: () => setItems(prev => {
        if (prev.some((item) => item.id === itemId)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      }),
    });
  };

  // Сохранение задачи (создание или редактирование)
  const handleSaveItem = (itemData) => {
    if (itemData.id) {
      currentCollection.setItems(prev => prev.map(i => (i.id === itemData.id ? applyItemEdit(i, itemData) : i)));
      setEditingItem(null);
    } else {
      currentCollection.setItems(prev => [createItem(itemData, { type: currentCollection.type, items: prev }), ...prev]);
      setIsCreateOpen(false);
    }
  };

  // Drag & Drop handlers
  const handleDragStart = (e, itemId) => {
    setDraggedItemId(itemId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', itemId.toString());
    e.currentTarget.style.opacity = '0.4';
    if (onDragStart) onDragStart(itemId);
  };

  const handleDragOver = (e, itemId) => {
    e.preventDefault();
    if (draggedItemId && draggedItemId !== itemId) {
      setDragOverItemId(itemId);
    }
  };

  const handleDragLeave = () => {
    setDragOverItemId(null);
  };

  const handleDrop = (e, targetItemId) => {
    e.preventDefault();
    e.stopPropagation();

    if (draggedItemId && draggedItemId !== targetItemId) {
      // Переставляем в том порядке, который человек видит на экране (sortedItems:
      // невыполненные сверху), а не в «сыром» массиве — иначе карточка прыгала не туда.
      const ids = sortedItems.map((i) => i.id);
      const from = ids.indexOf(draggedItemId);
      const to = ids.indexOf(targetItemId);
      if (from !== -1 && to !== -1) {
        ids.splice(to, 0, ids.splice(from, 1)[0]);
        const orderById = new Map(ids.map((id, index) => [id, index]));
        currentCollection.setItems((prev) => prev.map((item) => (
          orderById.has(item.id) ? { ...item, order: orderById.get(item.id) } : item
        )));
      }
    }

    setDraggedItemId(null);
    setDragOverItemId(null);
  };

  const handleDragEndLocal = (e) => {
    e.currentTarget.style.opacity = '1';
    if (onDragEnd) onDragEnd();
    setDraggedItemId(null);
    setDragOverItemId(null);
  };

  const activeTabLabel = TABS.find(t => t.id === activeTab)?.label || 'Задачи';

  return (
    // min-w-0: без него длинное слово в названии растягивает колонку шире экрана.
    <div className="flex-1 min-w-0 flex flex-col relative h-full">
      {/* Навигация по табам */}
      <TaskTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={TABS}
        counts={tabCounts}
      />

      {/* Контентная область со списком */}
      {/* Без scroll-fade: его маска (mask-image) «запирает» фон, и стеклянные
          карточки задач внутри перестают видеть обои и преломлять их. */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 custom-scrollbar">
        <div
          key={activeTab}
          // key пересоздаёт список при смене вкладки, animate-fade-in — плавное появление
          className="max-w-3xl mx-auto animate-fade-in"
        >
          {/* Квесты дня — только на вкладке задач и не во время поиска */}
          {activeTab === 'tasks' && !searchQuery.trim() && (
            dataLoading
              ? <div className="mb-4 h-11 rounded-2xl skeleton" aria-hidden="true" />
              : <><DuoQuestCard /><DailyQuests /></>
          )}

          <TaskList
            items={filteredItems}
            searching={Boolean(searchQuery.trim())}
            onClearSearch={() => setSearchQuery('')}
            loading={dataLoading}
            activeTab={activeTab}
            draggedItemId={draggedItemId}
            dragOverItemId={dragOverItemId}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onDragEnd={handleDragEndLocal}
            onToggleTask={onToggleTask}
            onDeleteTask={handleDelete}
            onStartEdit={(item) => setEditingItem(item)}
            onAddSubtask={onAddSubtask}
            onToggleSubtask={onToggleSubtask}
            onEditSubtask={onEditSubtask}
            onDeleteSubtask={onDeleteSubtask}
            onOpenArchive={() => setIsArchiveOpen(true)}
            onQuickAdd={searchQuery.trim() ? undefined : handleSaveItem}
          />
        </div>
      </div>

      {/* Нижняя панель поиска и добавления */}
      <TaskSearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder={`Поиск ${activeTab === 'goals' ? 'целей' : 'задач'}...`}
        onOpenCreate={() => setIsCreateOpen(true)}
      />

      {/* Модальное окно создания */}
      {/* key: новая модалка на каждое открытие — форма заполняется с нуля */}
      <TaskModal
        key={isCreateOpen ? 'create-open' : 'create-closed'}
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSave={handleSaveItem}
        activeTab={activeTab}
        folders={folders}
      />

      {/* Модальное окно редактирования */}
      <TaskModal
        key={editingItem ? `edit-${editingItem.id}` : 'edit-closed'}
        isOpen={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveItem}
        initialData={editingItem}
        activeTab={activeTab}
        folders={folders}
      />

      {/* Модальное окно архива */}
      <ArchiveModal
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        items={currentCollection.items.filter((item) => !isHabit(item))}
        activeTabLabel={activeTabLabel}
        onToggleTask={onToggleTask}
        onDeleteTask={handleDelete}
      />
    </div>
  );
}
