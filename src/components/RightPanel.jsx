import React, { useState, useMemo } from 'react';
import { createId } from '../utils/id';
import { IconPlus } from './Icons';

const RightPanel = ({ folders, tasks, setTasks, goals, setGoals, plans, setPlans, onAddFolder, onFolderClick, draggedTaskId }) => {
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderIcon, setNewFolderIcon] = useState('📁');

  // Обработка сброса на папку - теперь проверяет все типы (tasks, goals, plans)
  const handleDrop = (folderId) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (draggedTaskId) {
      // Проверяем, в каком списке находится перетаскиваемый элемент
      const isTask = tasks.find(t => t.id === draggedTaskId);
      const isGoal = goals.find(g => g.id === draggedTaskId);
      const isPlan = plans.find(p => p.id === draggedTaskId);

      if (isTask) {
        setTasks(tasks.map(task => 
          task.id === draggedTaskId ? { ...task, folder: folderId } : task
        ));
      } else if (isGoal) {
        setGoals(goals.map(goal => 
          goal.id === draggedTaskId ? { ...goal, folder: folderId } : goal
        ));
      } else if (isPlan) {
        setPlans(plans.map(plan => 
          plan.id === draggedTaskId ? { ...plan, folder: folderId } : plan
        ));
      }
    }
  };

  // Обработка наведения на папку
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Создание новой папки
  const handleCreateFolder = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!newFolderName.trim()) {
      alert('Введите название папки');
      return;
    }

    const newFolder = {
      id: createId(),
      name: newFolderName.trim(),
      icon: newFolderIcon || '📁'
    };
    
    if (onAddFolder) {
      onAddFolder(newFolder);
    }
    
    setNewFolderName('');
    setNewFolderIcon('📁');
    setIsAddingFolder(false);
  };

  // Отмена создания папки
  const handleCancelFolder = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsAddingFolder(false);
    setNewFolderName('');
    setNewFolderIcon('📁');
  };

  // Подсчёт задач в папке (мемоизировано, не пересчитывается на каждый рендер)
  const folderItemCounts = useMemo(() => {
    const counts = {};
    [...tasks, ...goals, ...plans].forEach(item => {
      if (item.folder) {
        counts[item.folder] = (counts[item.folder] || 0) + 1;
      }
    });
    return counts;
  }, [tasks, goals, plans]);

  return (
    <div className="w-48 border-l border-gray-300/30 flex flex-col p-4 bg-white/20 overflow-hidden h-full">
      <h3 className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wider flex-shrink-0">
        Folders
      </h3>
      
      <div className="space-y-3 flex-1 overflow-y-auto pr-2 custom-scrollbar">
        {folders && folders.length > 0 ? (
          folders.map(folder => {
            const itemsCount = folderItemCounts[folder.id] || 0;
            
            return (
              <div
                key={folder.id}
                className="folder-card cursor-pointer transition-all duration-300 hover:scale-105 p-3 rounded-xl bg-white/40 border border-gray-300/30"
                onDrop={handleDrop(folder.id)}
                onDragOver={handleDragOver}
                onClick={() => onFolderClick && onFolderClick(folder.id)}
              >
                <div className="flex flex-col items-center text-center gap-2">
                  <div className="w-12 h-12 rounded-xl bg-white/50 flex items-center justify-center text-2xl border border-gray-300/30 transition-all duration-300 hover:bg-purple-100/50 hover:border-purple-400/50">
                    {folder.icon}
                  </div>
                  <span className="text-xs font-medium text-gray-700">
                    {folder.name}
                  </span>
                  {itemsCount > 0 && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-purple-200/60 text-purple-700">
                      {itemsCount}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center text-xs text-gray-400 py-8">
            Нет папок
          </div>
        )}
      </div>

      {/* Модалка создания новой папки */}
      {isAddingFolder && (
        <div 
          className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-[1000]"
          onClick={handleCancelFolder}
        >
          <div 
            className="bg-white/95 backdrop-blur-xl rounded-2xl p-6 shadow-2xl border border-purple-200/50 w-80 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-semibold text-gray-800 mb-4">Новая папка</h4>
            
            <div className="space-y-4">
              {/* Поле для иконки */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">Иконка</label>
                <input
                  type="text"
                  value={newFolderIcon}
                  onChange={(e) => setNewFolderIcon(e.target.value.slice(0, 2))}
                  placeholder="📁"
                  className="w-full px-4 py-2 text-center text-3xl border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white/80"
                />
                <p className="text-xs text-gray-500 mt-1">Введите эмодзи (Win + .)</p>
              </div>

              {/* Поле для названия */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">Название</label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Название папки"
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white/80"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateFolder(e);
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      handleCancelFolder();
                    }
                  }}
                  autoFocus
                />
              </div>
            </div>

            {/* Кнопки действий */}
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={handleCancelFolder}
                className="flex-1 px-4 py-2 rounded-xl border border-gray-300 hover:bg-gray-100 transition-colors"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                className="flex-1 px-4 py-2 rounded-xl bg-purple-600 text-white hover:bg-purple-700 transition-colors"
              >
                Создать
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Кнопка добавления папки */}
      <button 
        type="button"
        onClick={() => setIsAddingFolder(true)}
        className="mt-4 p-3 border-2 border-dashed border-gray-300/40 hover:border-purple-400/60 hover:bg-purple-50/30 flex flex-col items-center gap-2 text-gray-500 hover:text-purple-600 transition-all duration-300 rounded-xl flex-shrink-0"
      >
        <IconPlus className="w-6 h-6" />
        <span className="text-xs font-medium">Добавить</span>
      </button>

      <style jsx>{`
        @keyframes scale-in {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .animate-scale-in {
          animation: scale-in 0.2s ease-out;
        }

        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }

        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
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

export default RightPanel;
