import React, { useState, useMemo } from 'react';
import { createId } from '../utils/id';

const MainContent = ({
  tasks, setTasks,
  goals, setGoals,
  plans, setPlans,
  onDragStart, onDragEnd,
  onToggleTask, // Новый проп
  onAddSubtask, onToggleSubtask, onEditSubtask, onDeleteSubtask // Подзадачи
}) => {

  const [activeTab, setActiveTab] = useState('tasks');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newItem, setNewItem] = useState({
    title: '',
    icon: '📝',
    statType: 'strength', // По умолчанию Сила
    statBonus: 10,
    xpReward: 10
  });
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dragOverItemId, setDragOverItemId] = useState(null);

  // Состояния для Архива завершенных задач
  const [showArchive, setShowArchive] = useState(false);
  const [archiveDisplayCount, setArchiveDisplayCount] = useState(20);

  // Подзадачи: тексты полей ввода (ключ — id задачи), свёрнутые задачи,
  // для какой задачи открыто поле добавления, и какая подзадача редактируется.
  const [subtaskInputs, setSubtaskInputs] = useState({});
  const [collapsedTasks, setCollapsedTasks] = useState({});
  const [addingSubtaskFor, setAddingSubtaskFor] = useState(null);
  const [editingSubtask, setEditingSubtask] = useState(null); // { taskId, subId, title }

  // Доступные иконки
  const availableIcons = ['🎯', '✅', '📋', '💡', '🚀', '⭐', '🔥', '💪', '📝', '💼', '🏆', '📚', '🎓', '⚡',];

  // Типы статов для выбора
  const statTypes = [
    { id: 'health', label: 'Здоровье', icon: '❤️', color: 'bg-red-100 border-red-300 text-red-700' },
    { id: 'strength', label: 'Сила', icon: '💪', color: 'bg-orange-100 border-orange-300 text-orange-700' },
    { id: 'mind', label: 'Разум', icon: '🧠', color: 'bg-purple-100 border-purple-300 text-purple-700' },
    { id: 'success', label: 'Успех', icon: '🌟', color: 'bg-yellow-100 border-yellow-300 text-yellow-700' },
  ];

  // Варианты бонусов - упрощаем
  const statBonusQuickOptions = [1, 3]; // Быстрый выбор
  const xpRewardQuickOptions = [15, 30]; // Быстрый выбор


  const tabs = [
    { id: 'goals', label: 'цели' },
    { id: 'tasks', label: 'задачи' },
    { id: 'plans', label: 'планы' }
  ];

  // Функция смены вкладки с анимацией
  const changeTab = (newTab) => {
    if (newTab !== activeTab) {
      setIsTransitioning(true);
      setTimeout(() => {
        setActiveTab(newTab);
        setTimeout(() => setIsTransitioning(false), 50);
      }, 300);
    }
  };

  // Получаем активный список в зависимости от вкладки (мемоизировано)
  const sortedItems = useMemo(() => {
    let items;
    switch (activeTab) {
      case 'goals': items = goals; break;
      case 'tasks': items = tasks; break;
      case 'plans': items = plans; break;
      default: items = [];
    }

    // Сортировка: невыполненные сначала, выполненные в конце
    // Используем slice() чтобы не мутировать оригинальный массив
    return [...items].sort((a, b) => {
      if (a.completed === b.completed) {
        return (a.order || 0) - (b.order || 0);
      }
      return a.completed ? 1 : -1;
    });
  }, [activeTab, tasks, goals, plans]);

  const filteredItems = useMemo(() =>
    sortedItems.filter(item =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase())
    ),
    [sortedItems, searchQuery]);

  const toggleItem = (itemId) => {
    // Используем проп onToggleTask если он есть
    if (onToggleTask) {
      const taskType = activeTab === 'goals' ? 'goals' : activeTab === 'plans' ? 'plans' : 'tasks';
      onToggleTask(itemId, taskType);
      return;
    }

    // Fallback на старую логику (если проп не передан)
    const updateItems = (items) => items.map(item => {
      if (item.id === itemId) {
        const newCompletedState = !item.completed;
        return {
          ...item,
          completed: newCompletedState,
          completedAt: newCompletedState ? new Date().toISOString() : null
        };
      }
      return item;
    });

    if (activeTab === 'goals') {
      setGoals(updateItems(goals));
    } else if (activeTab === 'tasks') {
      setTasks(updateItems(tasks));
    } else if (activeTab === 'plans') {
      setPlans(updateItems(plans));
    }
  };


  const deleteItem = (itemId) => {
    if (activeTab === 'goals') {
      setGoals(goals.filter(item => item.id !== itemId));
    } else if (activeTab === 'tasks') {
      setTasks(tasks.filter(item => item.id !== itemId));
    } else if (activeTab === 'plans') {
      setPlans(plans.filter(item => item.id !== itemId));
    }
  };

  const startEditing = (item) => {
    setEditingItem({ ...item });
  };

  const saveEdit = () => {
    if (editingItem && editingItem.title.trim()) {
      const finalItem = {
        ...editingItem,
        icon: editingItem.icon.trim() || '📝'
      };

      if (activeTab === 'goals') {
        setGoals(goals.map(item =>
          item.id === editingItem.id ? finalItem : item
        ));
      } else if (activeTab === 'tasks') {
        setTasks(tasks.map(item =>
          item.id === editingItem.id ? finalItem : item
        ));
      } else if (activeTab === 'plans') {
        setPlans(plans.map(item =>
          item.id === editingItem.id ? finalItem : item
        ));
      }
      setEditingItem(null);
    }
  };

  const cancelEdit = () => {
    setEditingItem(null);
  };

  const openCreateModal = () => {
    const defaultIcon = activeTab === 'goals' ? '🎯' : activeTab === 'tasks' ? '✅' : '📋';
    setNewItem({
      title: '',
      icon: defaultIcon,
      statType: 'strength',
      statBonus: 10,
      xpReward: 10
    });
    setIsCreating(true);
  };

  const closeCreateModal = () => {
    setIsCreating(false);
    setNewItem({
      title: '',
      icon: '📝',
      statType: 'strength',
      statBonus: 10,
      xpReward: 10
    });
  };

  const createItem = () => {
    if (newItem.title.trim()) {
      const item = {
        id: createId(),
        title: newItem.title.trim(),
        completed: false,
        icon: newItem.icon.trim() || '📝',
        folder: null,
        order: Date.now(), // порядок сортировки — это число, не идентификатор
        type: activeTab === 'goals' ? 'goal' : activeTab === 'plans' ? 'plan' : 'task',
        createdAt: new Date().toISOString(),
        completedAt: null,
        // Новые поля для RPG-системы
        statType: newItem.statType,
        statBonus: newItem.statBonus,
        xpReward: newItem.xpReward
      };

      if (activeTab === 'goals') {
        setGoals([item, ...goals]);
      } else if (activeTab === 'tasks') {
        setTasks([item, ...tasks]);
      } else if (activeTab === 'plans') {
        setPlans([item, ...plans]);
      }

      closeCreateModal();
    }
  };

  // Обработчик начала перетаскивания
  const handleDragStart = (e, itemId) => {
    setDraggedItemId(itemId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', itemId.toString());
    e.currentTarget.style.opacity = '0.4';

    if (onDragStart) {
      onDragStart(itemId);
    }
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
      let items;
      let setItems;

      if (activeTab === 'goals') {
        items = [...goals];
        setItems = setGoals;
      } else if (activeTab === 'tasks') {
        items = [...tasks];
        setItems = setTasks;
      } else if (activeTab === 'plans') {
        items = [...plans];
        setItems = setPlans;
      }

      const draggedIndex = items.findIndex(item => item.id === draggedItemId);
      const targetIndex = items.findIndex(item => item.id === targetItemId);

      if (draggedIndex !== -1 && targetIndex !== -1) {
        const [removed] = items.splice(draggedIndex, 1);
        items.splice(targetIndex, 0, removed);

        const updatedItems = items.map((item, index) => ({
          ...item,
          order: index
        }));

        setItems(updatedItems);
      }
    }

    setDraggedItemId(null);
    setDragOverItemId(null);
  };

  const handleDragEndLocal = (e) => {
    e.currentTarget.style.opacity = '1';

    if (onDragEnd) {
      onDragEnd();
    }

    setDraggedItemId(null);
    setDragOverItemId(null);
  };

  return (
    <div className="flex-1 flex flex-col relative">

      {/* Tabs */}
      <div className="flex justify-center items-center border-b border-gray-300/30 px-6">
        <div className="flex gap-8">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`px-8 py-4 text-base font-medium transition-all relative ${activeTab === tab.id
                ? 'text-gray-800'
                : 'text-gray-500 hover:text-gray-700'
                }`}
              onClick={() => changeTab(tab.id)}
            >
              {tab.label}
              {activeTab === tab.id && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-600 rounded-t-full"
                  style={{
                    animation: 'slideIn 0.3s ease-out'
                  }}
                ></div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6">
        <div
          key={activeTab}
          className={`max-w-3xl mx-auto transition-all duration-300 ${isTransitioning ? 'content-fade-out' : 'content-fade-in'
            }`}
        >

          {/* ARCHIVE VIEW */}
          {showArchive ? (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200/50">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => {
                      setShowArchive(false);
                      setArchiveDisplayCount(20);
                    }}
                    className="p-2 hover:bg-white/50 rounded-xl transition-all text-gray-500 hover:text-purple-600 flex items-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                    <span className="font-medium text-sm">Назад</span>
                  </button>
                  <h2 className="text-xl font-bold border-bg-gradient-to-r text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-blue-500">
                    Архив: {tabs.find(t => t.id === activeTab)?.label}
                  </h2>
                </div>
                <div className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-bold">
                  {filteredItems.filter(i => i.completed).length} завершено
                </div>
              </div>

              <div className="space-y-3">
                {filteredItems
                  .filter(item => item.completed)
                  .slice(0, archiveDisplayCount)
                  .map(item => (
                    <div
                      key={item.id}
                      className="group item-card"
                      style={{
                        background: 'rgba(255, 255, 255, 0.4)',
                        borderRadius: '16px',
                        border: '1px solid rgba(255, 255, 255, 0.8)',
                        padding: '16px 20px',
                        transition: 'all 0.3s ease',
                      }}
                    >
                      <div className="flex items-center gap-3">
                        {/* Checkbox */}
                        <button
                          onClick={() => toggleItem(item.id)}
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${item.completed
                            ? 'bg-purple-400 border-purple-400'
                            : 'border-gray-300 hover:border-purple-400 hover:scale-110'
                            }`}
                        >
                          {item.completed && (
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>

                        {/* Icon */}
                        <span className="text-2xl flex-shrink-0 opacity-50">
                          {item.icon || '📝'}
                        </span>

                        {/* Title */}
                        <span className="flex-1 text-base text-gray-400 line-through">
                          {item.title}
                        </span>

                        <div className="text-xs text-gray-400 font-medium">
                          {item.completedAt ? new Date(item.completedAt).toLocaleDateString() : ''}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => deleteItem(item.id)}
                            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                            title="Удалить навсегда"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>

              {filteredItems.filter(i => i.completed).length > archiveDisplayCount && (
                <div className="pt-4 flex justify-center">
                  <button
                    onClick={() => setArchiveDisplayCount(prev => prev + 20)}
                    className="px-6 py-2.5 bg-white/50 hover:bg-white/80 border border-gray-200 text-gray-600 hover:text-purple-600 font-medium text-sm rounded-xl transition-all shadow-sm flex items-center gap-2"
                  >
                    <span>Загрузить ещё (осталось {filteredItems.filter(i => i.completed).length - archiveDisplayCount})</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                  </button>
                </div>
              )}
            </div>
          ) : filteredItems.length > 0 ? (
            <div className="space-y-3">
              {(() => {
                const activeItems = filteredItems.filter(item => !item.completed);
                const completedItems = filteredItems.filter(item => item.completed);
                const completedToDisplay = completedItems.slice(0, 5); // Показываем только 5 последних

                const itemsToRender = [...activeItems, ...completedToDisplay];

                return (
                  <>
                    {itemsToRender.map((item, index) => {
                      // Если это первый выполненный элемент в отсортированном списке, показываем разделитель
                      const showDivider = item.completed && (index === 0 || !itemsToRender[index - 1].completed);

                      return (
                        <React.Fragment key={item.id}>
                          {showDivider && (
                            <div className="flex items-center gap-4 py-4 px-2 opacity-60">
                              <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-gray-400 to-gray-400" />
                              <span className="text-xs font-semibold text-gray-500 uppercase tracking-widest">
                                Завершённые
                              </span>
                              <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-gray-400 to-gray-400" />
                            </div>
                          )}

                          <div
                            draggable={!editingItem}
                            onDragStart={(e) => handleDragStart(e, item.id)}
                            onDragOver={(e) => handleDragOver(e, item.id)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, item.id)}
                            onDragEnd={handleDragEndLocal}
                            className={`group item-card ${dragOverItemId === item.id ? 'drag-over' : ''
                              } ${draggedItemId === item.id ? 'dragging' : ''
                              }`}
                            style={{
                              background: 'rgba(255, 255, 255, 0.75)',
                              borderRadius: '16px',
                              border: '1px solid rgba(255, 255, 255, 0.8)',
                              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.06)',
                              padding: '16px 20px',
                              transition: 'all 0.3s ease, transform 0.2s ease',
                              cursor: !editingItem ? 'grab' : 'default'
                            }}
                          >
                            {editingItem?.id === item.id ? (
                              /* Режим редактирования */
                              <div className="space-y-3">
                                <div className="flex items-center gap-3">
                                  <input
                                    type="text"
                                    value={editingItem.icon}
                                    onChange={(e) => setEditingItem({ ...editingItem, icon: e.target.value })}
                                    placeholder="😀"
                                    className="w-12 h-12 text-2xl text-center bg-purple-50 border-2 border-purple-200 rounded-lg focus:outline-none focus:border-purple-400 transition-all placeholder:text-gray-300"
                                    title="Нажмите Win+. для выбора эмодзи"
                                  />

                                  <input
                                    type="text"
                                    value={editingItem.title}
                                    onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveEdit();
                                      if (e.key === 'Escape') cancelEdit();
                                    }}
                                    className="flex-1 px-3 py-2 text-base border border-purple-200 rounded-lg focus:outline-none focus:border-purple-400"
                                    autoFocus
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={saveEdit}
                                    className="flex-1 py-2 text-sm font-medium bg-purple-100 text-purple-600 rounded-lg hover:bg-purple-200 transition-all"
                                  >
                                    Сохранить
                                  </button>
                                  <button
                                    onClick={cancelEdit}
                                    className="flex-1 py-2 text-sm font-medium bg-gray-100 text-gray-500 rounded-lg hover:bg-gray-200 transition-all"
                                  >
                                    Отмена
                                  </button>
                                </div>
                              </div>
                            ) : (
                              /* Обычный режим */
                              <div>
                                <div className="flex items-center gap-3">
                                {/* Checkbox */}
                                <button
                                  onClick={() => toggleItem(item.id)}
                                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${item.completed
                                    ? 'bg-purple-400 border-purple-400'
                                    : 'border-gray-300 hover:border-purple-400 hover:scale-110'
                                    }`}
                                >
                                  {item.completed && (
                                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                </button>

                                {/* Icon */}
                                <span className="text-2xl flex-shrink-0">
                                  {item.icon || '📝'}
                                </span>

                                {/* Title */}
                                <span
                                  className={`flex-1 text-base ${item.completed
                                    ? 'text-gray-400 line-through'
                                    : 'text-gray-700'
                                    }`}
                                >
                                  {item.title}
                                </span>

                                {/* RPG Info Badge - показывается только при hover */}
                                {item.statType && (
                                  <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 px-2 py-1 bg-purple-50 rounded-lg border border-purple-200 transition-opacity">
                                    <span className="text-xs">
                                      {statTypes.find(s => s.id === item.statType)?.icon}
                                    </span>
                                    <span className="text-xs font-medium text-purple-600">
                                      +{item.statBonus}
                                    </span>
                                    <span className="text-xs text-purple-400">|</span>
                                    <span className="text-xs font-medium text-blue-600">
                                      {item.xpReward}XP
                                    </span>
                                  </div>
                                )}

                                {/* Action Buttons */}
                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  {/* Свернуть/развернуть (если есть подзадачи) */}
                                  {item.subtasks && item.subtasks.length > 0 && (
                                    <button
                                      onClick={() => setCollapsedTasks(p => ({ ...p, [item.id]: !p[item.id] }))}
                                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
                                      title={collapsedTasks[item.id] ? 'Развернуть подзадачи' : 'Свернуть подзадачи'}
                                    >
                                      <svg className={`w-4 h-4 transition-transform ${collapsedTasks[item.id] ? '-rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                      </svg>
                                    </button>
                                  )}
                                  {/* Добавить подзадачу (для незавершённых) */}
                                  {!item.completed && (
                                    <button
                                      onClick={() => { setAddingSubtaskFor(item.id); setCollapsedTasks(p => ({ ...p, [item.id]: false })); }}
                                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-[#0ABAB5] hover:bg-cyan-50 rounded-lg transition-all"
                                      title="Добавить подзадачу"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14M5 12h14" />
                                      </svg>
                                    </button>
                                  )}
                                  <button
                                    onClick={() => startEditing(item)}
                                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 rounded-lg transition-all"
                                    title="Редактировать"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                    </svg>
                                  </button>
                                  <button
                                    onClick={() => deleteItem(item.id)}
                                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                    title="Удалить"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                </div>
                                </div>

                                {/* Подзадачи */}
                                {((item.subtasks && item.subtasks.length > 0) || addingSubtaskFor === item.id) && (
                                  <div className="mt-3 pl-8" onMouseDown={(e) => e.stopPropagation()}>
                                    {item.subtasks && item.subtasks.length > 0 && (
                                      <>
                                        {/* Прогресс-бар X/Y — клик сворачивает/разворачивает список */}
                                        <button
                                          onClick={() => setCollapsedTasks(p => ({ ...p, [item.id]: !p[item.id] }))}
                                          className="w-full flex items-center gap-2 mb-2"
                                          title={collapsedTasks[item.id] ? 'Развернуть' : 'Свернуть'}
                                        >
                                          <div className="flex-1 h-1.5 bg-gray-200/70 rounded-full overflow-hidden">
                                            <div
                                              className="h-full bg-[#0ABAB5] rounded-full transition-all duration-300"
                                              style={{ width: `${(item.subtasks.filter(s => s.completed).length / item.subtasks.length) * 100}%` }}
                                            />
                                          </div>
                                          <span className="text-xs font-medium text-gray-500 tabular-nums">
                                            {item.subtasks.filter(s => s.completed).length}/{item.subtasks.length}
                                          </span>
                                        </button>

                                        {/* Список подзадач (скрыт при сворачивании) */}
                                        {!collapsedTasks[item.id] && (
                                          <div className="space-y-1">
                                            {item.subtasks.map(sub => {
                                              const isEditing = editingSubtask && editingSubtask.taskId === item.id && editingSubtask.subId === sub.id;
                                              return (
                                                <div key={sub.id} className="group/sub flex items-center gap-2 rounded-lg px-1 py-0.5 hover:bg-white/50 transition-colors">
                                                  <button
                                                    onClick={() => onToggleSubtask && onToggleSubtask(item.id, sub.id)}
                                                    className={`w-4 h-4 rounded-md border flex items-center justify-center flex-shrink-0 transition-all ${sub.completed ? 'bg-[#0ABAB5] border-[#0ABAB5]' : 'border-gray-300 hover:border-[#0ABAB5]'}`}
                                                  >
                                                    {sub.completed && (
                                                      <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                      </svg>
                                                    )}
                                                  </button>

                                                  {isEditing ? (
                                                    <input
                                                      autoFocus
                                                      value={editingSubtask.title}
                                                      onChange={(e) => setEditingSubtask(prev => ({ ...prev, title: e.target.value }))}
                                                      onKeyDown={(e) => {
                                                        if (e.key === 'Enter') { onEditSubtask && onEditSubtask(item.id, sub.id, editingSubtask.title); setEditingSubtask(null); }
                                                        if (e.key === 'Escape') setEditingSubtask(null);
                                                      }}
                                                      onBlur={() => { onEditSubtask && onEditSubtask(item.id, sub.id, editingSubtask.title); setEditingSubtask(null); }}
                                                      className="flex-1 text-sm px-2 py-0.5 rounded-md border border-[#0ABAB5]/50 focus:outline-none focus:border-[#0ABAB5] text-gray-700"
                                                    />
                                                  ) : (
                                                    <span
                                                      onDoubleClick={() => setEditingSubtask({ taskId: item.id, subId: sub.id, title: sub.title })}
                                                      className={`flex-1 text-sm cursor-text ${sub.completed ? 'text-gray-400 line-through' : 'text-gray-600'}`}
                                                    >
                                                      {sub.title}
                                                    </span>
                                                  )}

                                                  {!isEditing && (
                                                    <div className="flex gap-0.5 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                                                      <button
                                                        onClick={() => setEditingSubtask({ taskId: item.id, subId: sub.id, title: sub.title })}
                                                        className="w-6 h-6 flex items-center justify-center text-gray-300 hover:text-purple-500 rounded-md transition-all"
                                                        title="Редактировать"
                                                      >
                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                                      </button>
                                                      <button
                                                        onClick={() => onDeleteSubtask && onDeleteSubtask(item.id, sub.id)}
                                                        className="w-6 h-6 flex items-center justify-center text-gray-300 hover:text-red-400 rounded-md transition-all"
                                                        title="Удалить"
                                                      >
                                                        <svg className="w-3.5 h-3.5" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round"><path d="M2 2l6 6M8 2l-6 6" /></svg>
                                                      </button>
                                                    </div>
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </>
                                    )}

                                    {/* Поле добавления — появляется только по кнопке «+» */}
                                    {addingSubtaskFor === item.id && (
                                      <input
                                        autoFocus
                                        type="text"
                                        placeholder="Новая подзадача — Enter"
                                        value={subtaskInputs[item.id] || ''}
                                        onChange={(e) => setSubtaskInputs(prev => ({ ...prev, [item.id]: e.target.value }))}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' && e.target.value.trim()) {
                                            onAddSubtask && onAddSubtask(item.id, e.target.value);
                                            setSubtaskInputs(prev => ({ ...prev, [item.id]: '' }));
                                          }
                                          if (e.key === 'Escape') { setAddingSubtaskFor(null); setSubtaskInputs(prev => ({ ...prev, [item.id]: '' })); }
                                        }}
                                        onBlur={() => { if (!(subtaskInputs[item.id] || '').trim()) setAddingSubtaskFor(null); }}
                                        className="mt-2 w-full text-sm px-2 py-1 bg-white/60 rounded-lg border border-[#0ABAB5]/40 focus:outline-none focus:border-[#0ABAB5] placeholder:text-gray-400 text-gray-600"
                                      />
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </React.Fragment>
                      );
                    })}

                    {/* Кнопка "Архив" если выполненных задач больше 5 */}
                    {filteredItems.filter(i => i.completed).length > 5 && (
                      <div className="pt-4 pb-8 flex justify-center">
                        <button
                          onClick={() => {
                            setShowArchive(true);
                            setArchiveDisplayCount(20);
                          }}
                          className="group flex items-center gap-3 px-6 py-3 bg-white/40 hover:bg-white/80 border border-purple-200/50 hover:border-purple-300 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                            </svg>
                          </div>
                          <div className="text-left">
                            <span className="block text-sm font-semibold text-gray-700 group-hover:text-purple-700 transition-colors">
                              Архив завершённых
                            </span>
                            <span className="block text-xs text-gray-500 group-hover:text-purple-500/80 transition-colors">
                              Посмотреть все ({filteredItems.filter(i => i.completed).length})
                            </span>
                          </div>
                          <svg className="w-5 h-5 text-gray-400 group-hover:text-purple-500 group-hover:translate-x-1 transition-all ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          ) : (
            <div
              className="flex flex-col items-center justify-center py-20"
              style={{
                background: 'rgba(255, 255, 255, 0.5)',
                borderRadius: '24px',
                border: '1px solid rgba(255, 255, 255, 0.8)',
              }}
            >
              <div className="text-6xl mb-4">
                {activeTab === 'goals' ? '🎯' : activeTab === 'tasks' ? '✅' : '📋'}
              </div>
              <p className="text-gray-400 text-sm">
                {activeTab === 'goals' ? 'Нет целей' : activeTab === 'tasks' ? 'Нет задач' : 'Нет планов'}
              </p>
              <p className="text-gray-300 text-xs mt-1">Добавьте первую запись</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="p-4 rounded-br-[32px] border-t border-gray-300/30">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <div
            className={`search-bar relative flex items-center flex-1 h-[60px] px-6 gap-3 rounded-full overflow-hidden ${isSearchFocused ? 'search-focused' : ''
              }`}
          >
            <div
              className="absolute top-0 left-0 right-0 h-1/2 rounded-t-full pointer-events-none"
              style={{
                background: 'linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 100%)',
              }}
            />

            <div
              className="absolute inset-0 rounded-full pointer-events-none opacity-30"
              style={{
                background: 'linear-gradient(135deg, rgba(255,0,150,0.1) 0%, rgba(0,255,255,0.1) 50%, rgba(255,255,0,0.05) 100%)',
              }}
            />

            <input
              type="text"
              className="flex-1 bg-transparent text-gray-800 placeholder-gray-500/70 outline-none text-base font-medium relative z-10"
              placeholder={`Поиск ${activeTab === 'goals' ? 'целей' : activeTab === 'tasks' ? 'задач' : 'планов'}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
            />

            <button
              className="relative z-10 w-10 h-10 flex items-center justify-center rounded-full transition-all duration-200 hover:bg-white/30 active:scale-95 flex-shrink-0"
              title="Поиск"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
          </div>

          <button
            onClick={openCreateModal}
            className="add-button relative flex items-center justify-center flex-shrink-0 overflow-hidden"
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%'
            }}
            title={`Добавить ${activeTab === 'goals' ? 'цель' : activeTab === 'tasks' ? 'задачу' : 'план'}`}
          >
            <div className="button-gradient"></div>

            <svg className="button-icon w-7 h-7 relative z-10 transition-all duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
      </div>

      {/* Create Modal */}
      {isCreating && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-6"
          onClick={closeCreateModal}
          style={{
            animation: 'modalFadeIn 0.3s ease-out'
          }}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto custom-scrollbar"
            style={{
              background: 'rgba(255, 255, 255, 0.95)',
              borderRadius: '24px',
              border: '1px solid rgba(255, 255, 255, 0.9)',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
              padding: '28px',
              animation: 'modalSlideIn 0.3s ease-out'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold text-gray-800 mb-5">
              Создать {activeTab === 'goals' ? 'цель' : activeTab === 'tasks' ? 'задачу' : 'план'}
            </h3>

            <div className="space-y-4">
              {/* Иконка - компактный вариант */}
              <div>
                <label className="text-sm font-medium text-gray-600 block mb-2">Иконка</label>
                <div className="flex items-start gap-3">
                  {/* Кастомная иконка слева */}
                  <div className="flex-shrink-0">
                    <input
                      type="text"
                      value={newItem.icon}
                      onChange={(e) => setNewItem({ ...newItem, icon: e.target.value })}
                      placeholder="😀"
                      className="w-14 h-14 text-2xl text-center bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200 transition-all placeholder:text-gray-300"
                      title="Win + . для выбора"
                    />
                    <p className="text-[10px] text-gray-400 text-center mt-1">Своя</p>
                  </div>

                  {/* Готовые иконки справа */}
                  <div className="flex-1 grid grid-cols-7 gap-1.5">
                    {availableIcons.map((icon, i) => (
                      <button
                        key={i}
                        onClick={() => setNewItem({ ...newItem, icon })}
                        className={`w-10 h-10 flex items-center justify-center text-xl rounded-lg transition-all ${newItem.icon === icon
                          ? 'bg-purple-100 border-2 border-purple-400 scale-105'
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
                  value={newItem.title}
                  onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') createItem();
                    if (e.key === 'Escape') closeCreateModal();
                  }}
                  className="w-full px-3 py-2.5 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 focus:bg-white transition-all placeholder:text-gray-400"
                  placeholder="Введите название..."
                  autoFocus
                />
              </div>

              {/* Выбор стата - компактно */}
              <div>
                <label className="text-sm font-medium text-gray-600 block mb-2">Какую характеристику прокачивает?</label>
                <div className="grid grid-cols-2 gap-2">
                  {statTypes.map(stat => (
                    <button
                      key={stat.id}
                      onClick={() => setNewItem({ ...newItem, statType: stat.id })}
                      className={`p-2.5 rounded-lg border-2 transition-all flex items-center gap-2 text-sm ${newItem.statType === stat.id
                        ? stat.color + ' scale-105'
                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                    >
                      <span className="text-xl">{stat.icon}</span>
                      <span className="font-medium">{stat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Бонус и XP в одну строку */}
              <div className="grid grid-cols-2 gap-3">
                {/* Бонус стата */}
                <div>
                  <label className="text-sm font-medium text-gray-600 block mb-2">Сколько единиц прокачки?</label>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    {/* Кнопка 0 */}
                    <button
                      onClick={() => setNewItem({ ...newItem, statBonus: 0 })}
                      className={`py-2.5 rounded-lg border-2 font-bold text-sm transition-all ${newItem.statBonus === 0
                        ? 'bg-purple-100 border-purple-400 text-purple-700 scale-105'
                        : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                        }`}
                    >
                      0
                    </button>

                    {/* Поле ввода своего значения */}
                    <input
                      type="number"
                      value={newItem.statBonus === 0 ? '' : newItem.statBonus}
                      onChange={(e) => {
                        const val = e.target.value === '' ? 0 : parseInt(e.target.value) || 0;
                        setNewItem({ ...newItem, statBonus: val });
                      }}
                      placeholder="100"
                      className="py-2.5 px-3 rounded-lg border-2 border-gray-200 text-sm font-bold text-center focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-200 transition-all"
                    />
                  </div>

                  {/* Быстрый выбор */}
                  <div className="grid grid-cols-2 gap-2">
                    {statBonusQuickOptions.map(val => (
                      <button
                        key={val}
                        onClick={() => setNewItem({ ...newItem, statBonus: val })}
                        className={`py-2.5 rounded-lg border-2 font-bold text-sm transition-all ${newItem.statBonus === val
                          ? 'bg-purple-100 border-purple-400 text-purple-700 scale-105'
                          : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                          }`}
                      >
                        +{val}
                      </button>
                    ))}
                  </div>
                </div>

                {/* XP награда */}
                <div>
                  <label className="text-sm font-medium text-gray-600 block mb-2">Сколько опыта даёт?</label>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    {/* Кнопка 0 */}
                    <button
                      onClick={() => setNewItem({ ...newItem, xpReward: 0 })}
                      className={`py-2.5 rounded-lg border-2 font-bold text-sm transition-all ${newItem.xpReward === 0
                        ? 'bg-blue-100 border-blue-400 text-blue-700 scale-105'
                        : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                        }`}
                    >
                      0
                    </button>

                    {/* Поле ввода своего значения */}
                    <input
                      type="number"
                      value={newItem.xpReward === 0 ? '' : newItem.xpReward}
                      onChange={(e) => {
                        const val = e.target.value === '' ? 0 : parseInt(e.target.value) || 0;
                        setNewItem({ ...newItem, xpReward: val });
                      }}
                      placeholder="100"
                      className="py-2.5 px-3 rounded-lg border-2 border-gray-200 text-sm font-bold text-center focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-200 transition-all"
                    />
                  </div>

                  {/* Быстрый выбор */}
                  <div className="grid grid-cols-2 gap-2">
                    {xpRewardQuickOptions.map(val => (
                      <button
                        key={val}
                        onClick={() => setNewItem({ ...newItem, xpReward: val })}
                        className={`py-2.5 rounded-lg border-2 font-bold text-sm transition-all ${newItem.xpReward === val
                          ? 'bg-blue-100 border-blue-400 text-blue-700 scale-105'
                          : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                          }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>



              {/* Кнопки */}
              <div className="flex gap-3 pt-3">
                <button
                  onClick={createItem}
                  disabled={!newItem.title.trim()}
                  className="flex-1 py-2.5 bg-gradient-to-r from-purple-200 to-purple-300 hover:from-purple-300 hover:to-purple-400 disabled:from-gray-100 disabled:to-gray-100 disabled:text-gray-300 text-purple-700 font-medium text-sm rounded-xl transition-all duration-200 shadow-sm hover:shadow-md disabled:shadow-none"
                >
                  Создать
                </button>
                <button
                  onClick={closeCreateModal}
                  className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-medium text-sm rounded-xl transition-all"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes itemSlideIn {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes slideIn {
          0% {
            transform: scaleX(0);
          }
          100% {
            transform: scaleX(1);
          }
        }

        @keyframes modalFadeIn {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }

        @keyframes modalSlideIn {
          0% {
            opacity: 0;
            transform: translateY(-30px) scale(0.95);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes rotate {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        .content-fade-out {
          opacity: 0;
          transform: translateX(-20px);
        }

        .content-fade-in {
          opacity: 1;
          transform: translateX(0);
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .animate-fade-in {
          animation: fadeIn 0.3s ease-out forwards;
        }

        .item-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
        }

        .item-card:active {
          cursor: grabbing !important;
        }

        .item-card.dragging {
          opacity: 0.4;
          transform: scale(1.05);
        }

        .item-card.drag-over {
          transform: translateY(-8px);
          box-shadow: 0 12px 32px rgba(168, 85, 247, 0.3);
          border-color: rgba(168, 85, 247, 0.5) !important;
          background: rgba(240, 230, 255, 0.9) !important;
        }

        .search-bar {
          background: linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.4) 0%,
            rgba(255, 255, 255, 0.1) 50%,
            rgba(255, 255, 255, 0.3) 100%
          );
          backdrop-filter: blur(24px) saturate(1.5) brightness(1.05);
          -webkit-backdrop-filter: blur(24px) saturate(1.5) brightness(1.05);
          border: 1px solid rgba(255, 255, 255, 0.5);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08),
                      0 2px 8px rgba(0, 0, 0, 0.04),
                      inset 0 2px 4px rgba(255, 255, 255, 0.8),
                      inset 0 -1px 2px rgba(255, 255, 255, 0.3),
                      inset 0 0 20px rgba(255, 255, 255, 0.15);
          transition: all 0.3s ease;
        }

        .search-bar:hover {
          transform: scale(1.02);
          box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12),
                      0 4px 12px rgba(0, 0, 0, 0.06),
                      inset 0 2px 4px rgba(255, 255, 255, 0.9),
                      inset 0 -1px 2px rgba(255, 255, 255, 0.4);
        }

        .search-bar.search-focused {
          transform: scale(1.02);
          border-color: rgba(168, 85, 247, 0.5);
          box-shadow: 0 12px 40px rgba(168, 85, 247, 0.15),
                      0 4px 16px rgba(168, 85, 247, 0.1),
                      0 0 0 3px rgba(168, 85, 247, 0.1),
                      inset 0 2px 6px rgba(255, 255, 255, 0.9);
          background: linear-gradient(
            135deg,
            rgba(240, 230, 255, 0.5) 0%,
            rgba(230, 220, 255, 0.3) 50%,
            rgba(240, 230, 255, 0.5) 100%
          );
        }

        .add-button {
          background: linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.5) 0%,
            rgba(255, 255, 255, 0.2) 50%,
            rgba(255, 255, 255, 0.4) 100%
          );
          backdrop-filter: blur(24px) saturate(1.5) brightness(1.05);
          -webkit-backdrop-filter: blur(24px) saturate(1.5) brightness(1.05);
          border: 2px solid rgba(255, 255, 255, 0.6);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08),
                      0 2px 8px rgba(0, 0, 0, 0.04),
                      inset 0 2px 4px rgba(255, 255, 255, 0.8);
          transition: all 0.3s ease;
        }

        .button-gradient {
          position: absolute;
          inset: -50%;
          background: conic-gradient(
            from 0deg,
            transparent 0deg,
            rgba(168, 85, 247, 0.4) 90deg,
            rgba(192, 132, 252, 0.6) 180deg,
            rgba(216, 180, 254, 0.4) 270deg,
            transparent 360deg
          );
          opacity: 0;
          transition: opacity 0.3s ease;
        }

        .add-button:hover .button-gradient {
          opacity: 1;
          animation: rotate 3s linear infinite;
        }

        .add-button:hover {
          border-color: rgba(192, 132, 252, 0.6);
          box-shadow: 0 12px 40px rgba(168, 85, 247, 0.2),
                      0 4px 16px rgba(168, 85, 247, 0.15),
                      inset 0 2px 6px rgba(255, 255, 255, 0.9);
        }

        .add-button:hover .button-icon {
          color: #9333ea;
          transform: rotate(90deg);
        }

        .add-button:active {
          transform: scale(0.95);
          box-shadow: 0 4px 16px rgba(168, 85, 247, 0.3),
                      inset 0 2px 8px rgba(168, 85, 247, 0.2);
        }

        .add-button:active .button-icon {
          transform: rotate(90deg) scale(0.9);
        }

        .button-icon {
          color: #6b7280;
        }

          /* Убираем стрелочки у number input */
  input[type="number"]::-webkit-inner-spin-button,
  input[type="number"]::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  input[type="number"] {
    -moz-appearance: textfield;
    appearance: textfield;
  }

  
.custom-scrollbar::-webkit-scrollbar {
    width: 6px;
  }

  .custom-scrollbar::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.05);
    border-radius: 10px;
  }

  .custom-scrollbar::-webkit-scrollbar-thumb {
    background: rgba(168, 85, 247, 0.3);
    border-radius: 10px;
  }

  .custom-scrollbar::-webkit-scrollbar-thumb:hover {
    background: rgba(168, 85, 247, 0.5);
  }
      `}</style>
    </div>
  );
};

export default MainContent;
