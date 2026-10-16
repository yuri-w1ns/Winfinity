import React, { useState, useMemo } from 'react';
import { createId } from '../utils/id';
import { clampXP, clampStatBonus, DEFAULT_TASK_SIZE } from '../lib/gameRules';
import TaskTabs from './tasks/TaskTabs';
import TaskList from './tasks/TaskList';
import TaskModal from './tasks/TaskModal';
import ArchiveModal from './tasks/ArchiveModal';
import TaskSearchBar from './tasks/TaskSearchBar';
import DailyQuests from './tasks/DailyQuests';
import MoodCheckIn from './tasks/MoodCheckIn';
import { useAppStore } from '../store/useAppStore';
import { withTodayState, habitStreak } from '../lib/completions';
import { isHabit } from '../lib/gameRules';

const STAT_TYPES = [
  { id: 'health', label: 'Здоровье', icon: '❤️', color: 'bg-red-100 border-red-300 text-red-700' },
  { id: 'strength', label: 'Сила', icon: '💪', color: 'bg-orange-100 border-orange-300 text-orange-700' },
  { id: 'mind', label: 'Разум', icon: '🧠', color: 'bg-purple-100 border-purple-300 text-purple-700' },
  { id: 'success', label: 'Успех', icon: '🌟', color: 'bg-yellow-100 border-yellow-300 text-yellow-700' },
];

const TABS = [
  { id: 'goals', label: 'Цели' },
  { id: 'tasks', label: 'Задачи' },
  { id: 'plans', label: 'Планы' }
];

export default function MainContent({
  tasks = [],
  setTasks,
  goals = [],
  setGoals,
  plans = [],
  setPlans,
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
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Состояние модалок
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);

  // Drag & Drop
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dragOverItemId, setDragOverItemId] = useState(null);

  // Переключение вкладки с анимацией
  const changeTab = (newTab) => {
    if (newTab !== activeTab) {
      setIsTransitioning(true);
      setTimeout(() => {
        setActiveTab(newTab);
        setTimeout(() => setIsTransitioning(false), 50);
      }, 200);
    }
  };

  // Выбор активной коллекции и сеттера
  const currentCollection = useMemo(() => {
    switch (activeTab) {
      case 'goals': return { items: goals, setItems: setGoals, type: 'goal' };
      case 'plans': return { items: plans, setItems: setPlans, type: 'plan' };
      default: return { items: tasks, setItems: setTasks, type: 'task' };
    }
  }, [activeTab, tasks, goals, plans, setTasks, setGoals, setPlans]);

  // Журнал выполнений: у привычки «выполнено» = отмечена сегодня, плюс её серия.
  const completions = useAppStore((s) => s.completions);
  const folders = useAppStore((s) => s.folders);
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
    plans: plans.filter(p => !p.completed).length,
  }), [goals, tasks, plans, completions]);

  // Переключение состояния задачи (логика и опыт — в useTaskData)
  const handleToggle = (itemId) => onToggleTask(itemId);

  // Удаление задачи
  const handleDelete = (itemId) => {
    currentCollection.setItems(prev => prev.filter(item => item.id !== itemId));
  };

  // Сохранение задачи (создание или редактирование)
  const handleSaveItem = (itemData) => {
    if (itemData.id) {
      // Редактирование
      // У выполненной задачи награду не меняем: иначе можно «выполнить» за 1 XP,
      // поднять награду до максимума и снять отметку (или наоборот) и нафармить опыт.
      currentCollection.setItems(prev =>
        prev.map(i => {
          if (i.id !== itemData.id) return i;
          const merged = { ...i, ...itemData };
          return i.completed
            ? { ...merged, xpReward: i.xpReward, statBonus: i.statBonus, statType: i.statType }
            : merged;
        })
      );
      setEditingItem(null);
    } else {
      // Создание
      const newItem = {
        id: createId(),
        title: itemData.title,
        completed: false,
        icon: itemData.icon || '📝',
        folder: itemData.folder ?? null,
        // Новый элемент — наверх списка: порядок меньше всех существующих.
        order: Math.min(0, ...currentCollection.items.map(i => i.order || 0)) - 1,
        type: currentCollection.type,
        createdAt: new Date().toISOString(),
        completedAt: null,
        statType: itemData.statType || 'strength',
        statBonus: clampStatBonus(itemData.statBonus ?? DEFAULT_TASK_SIZE.statBonus),
        xpReward: clampXP(itemData.xpReward ?? DEFAULT_TASK_SIZE.xp),
        repeatDays: itemData.repeatDays ?? null,
        subtasks: []
      };
      currentCollection.setItems(prev => [newItem, ...prev]);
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
      const items = [...currentCollection.items];
      const draggedIndex = items.findIndex(i => i.id === draggedItemId);
      const targetIndex = items.findIndex(i => i.id === targetItemId);

      if (draggedIndex !== -1 && targetIndex !== -1) {
        const [removed] = items.splice(draggedIndex, 1);
        items.splice(targetIndex, 0, removed);

        const reordered = items.map((item, index) => ({
          ...item,
          order: index,
        }));
        currentCollection.setItems(reordered);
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
        onTabChange={changeTab}
        tabs={TABS}
        counts={tabCounts}
      />

      {/* Контентная область со списком */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 custom-scrollbar">
        <div
          key={activeTab}
          className={`max-w-3xl mx-auto transition-all duration-200 ${
            isTransitioning ? 'opacity-0 scale-[0.98]' : 'opacity-100 scale-100'
          }`}
        >
          {/* Настроение и квесты дня — только на вкладке задач и не во время поиска */}
          {activeTab === 'tasks' && !searchQuery.trim() && (
            <>
              <MoodCheckIn />
              <DailyQuests />
            </>
          )}

          <TaskList
            items={filteredItems}
            statTypes={STAT_TYPES}
            activeTab={activeTab}
            draggedItemId={draggedItemId}
            dragOverItemId={dragOverItemId}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onDragEnd={handleDragEndLocal}
            onToggleTask={handleToggle}
            onDeleteTask={handleDelete}
            onStartEdit={(item) => setEditingItem(item)}
            onAddSubtask={onAddSubtask}
            onToggleSubtask={onToggleSubtask}
            onEditSubtask={onEditSubtask}
            onDeleteSubtask={onDeleteSubtask}
            onOpenArchive={() => setIsArchiveOpen(true)}
          />
        </div>
      </div>

      {/* Нижняя панель поиска и добавления */}
      <TaskSearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder={`Поиск ${activeTab === 'goals' ? 'целей' : activeTab === 'tasks' ? 'задач' : 'планов'}...`}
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
        statTypes={STAT_TYPES}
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
        statTypes={STAT_TYPES}
        folders={folders}
      />

      {/* Модальное окно архива */}
      <ArchiveModal
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        items={currentCollection.items.filter((item) => !isHabit(item))}
        activeTabLabel={activeTabLabel}
        onToggleTask={handleToggle}
        onDeleteTask={handleDelete}
      />
    </div>
  );
}
