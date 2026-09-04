import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { createId } from '../utils/id';
import { IconPlus, IconClose } from './Icons';

const FOLDER_PRESET_ICONS = ['📁', '💼', '🚀', '📚', '🎯', '⭐', '💡', '🎨', '💻', '🎮', '🏠', '❤️', '🔥', '⚡'];

const FORBIDDEN_CHARS_REGEX = /[<>'";\\`{}$]/g;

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

const RightPanel = ({ folders, tasks, setTasks, goals, setGoals, plans, setPlans, onAddFolder, onFolderClick, draggedTaskId }) => {
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderIcon, setNewFolderIcon] = useState('📁');
  const [charWarning, setCharWarning] = useState(false);

  // Обработка сброса на папку - теперь проверяет все типы (tasks, goals, plans)
  const handleDrop = (folderId) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (draggedTaskId) {
      setTasks(prev => prev.map(task => 
        task.id === draggedTaskId ? { ...task, folder: folderId } : task
      ));
      setGoals(prev => prev.map(goal => 
        goal.id === draggedTaskId ? { ...goal, folder: folderId } : goal
      ));
      setPlans(prev => prev.map(plan => 
        plan.id === draggedTaskId ? { ...plan, folder: folderId } : plan
      ));
    }
  };

  // Обработка наведения на папку
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Валидация названия
  const handleNameChange = (e) => {
    const val = e.target.value;
    if (FORBIDDEN_CHARS_REGEX.test(val)) {
      setCharWarning(true);
      setTimeout(() => setCharWarning(false), 2500);
      setNewFolderName(val.replace(FORBIDDEN_CHARS_REGEX, ''));
    } else {
      setNewFolderName(val);
    }
  };

  // Создание новой папки
  const handleCreateFolder = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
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
    setCharWarning(false);
  };

  // Подсчёт задач в папке (мемоизировано)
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
      <h3 className="text-xs font-bold text-gray-700/90 mb-3 uppercase tracking-wider flex-shrink-0 drop-shadow-sm">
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
          <div className="flex flex-col items-center justify-center text-center py-8 px-2 rounded-2xl bg-white/35 border border-white/40 shadow-sm">
            <span className="text-3xl mb-1.5 opacity-70">📁</span>
            <span className="text-xs font-bold text-gray-700">Нет папок</span>
            <span className="text-[11px] text-gray-500 mt-1">Создайте папку ниже</span>
          </div>
        )}
      </div>

      {/* Модалка создания новой папки (в Portal для глобального центрирования) */}
      {isAddingFolder && createPortal(
        <div 
          className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[9999] p-4"
          onClick={handleCancelFolder}
        >
          <div 
            className="bg-white/95 backdrop-blur-xl rounded-2xl p-6 shadow-2xl border border-purple-200/50 w-88 max-w-sm animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-bold text-gray-800">Новая папка</h4>
              <button
                type="button"
                onClick={handleCancelFolder}
                className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
              >
                <IconClose className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              {/* Поле для иконки с заготовленными вариантами */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-2">Иконка папки</label>
                <div className="flex items-center gap-3 mb-2.5">
                  <input
                    type="text"
                    value={newFolderIcon}
                    onChange={(e) => setNewFolderIcon(extractSingleEmoji(e.target.value) || '📁')}
                    onFocus={(e) => e.target.select()}
                    placeholder="📁"
                    className="w-14 h-14 text-center text-3xl border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white/90 cursor-pointer"
                    title="Нажмите чтобы изменить эмодзи"
                  />
                  <div className="text-xs text-gray-500 leading-relaxed">
                    Выберите готовую иконку ниже или нажмите на поле для ввода своей
                  </div>
                </div>

                {/* Сетка заготовок иконок */}
                <div className="grid grid-cols-7 gap-1.5 p-2 bg-gray-50 rounded-xl border border-gray-200/80">
                  {FOLDER_PRESET_ICONS.map((icon, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setNewFolderIcon(icon)}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center text-xl transition-all ${
                        newFolderIcon === icon
                          ? 'bg-purple-100 border-2 border-purple-500 scale-110 shadow-sm'
                          : 'bg-white hover:bg-gray-100 border border-gray-200'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              {/* Поле для названия */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Название</label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={handleNameChange}
                  placeholder="Название папки"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white text-sm"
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
                {charWarning && (
                  <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 mt-1.5 animate-fade-in shadow-sm">
                    <span>⚠️</span>
                    <span>Спецсимволы запрещены для безопасности</span>
                  </div>
                )}
              </div>
            </div>

            {/* Кнопки действий */}
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={handleCancelFolder}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                className="flex-1 px-4 py-2.5 rounded-xl bg-purple-600 text-white hover:bg-purple-700 text-sm font-semibold shadow-md transition-colors"
              >
                Создать
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Кнопка добавления папки (стиль совпадает со строкой поиска) */}
      <button 
        type="button"
        onClick={() => setIsAddingFolder(true)}
        className="mt-4 p-3 rounded-2xl flex items-center justify-center gap-2.5 text-gray-700 hover:text-purple-700 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] shadow-sm hover:shadow-md flex-shrink-0 group relative overflow-hidden"
        style={{
          background: 'rgba(255, 255, 255, 0.55)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.8)',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
        }}
        title="Добавить новую папку"
      >
        <div
          className="absolute top-0 left-0 right-0 h-1/2 rounded-t-2xl pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        <div className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors relative z-10">
          <IconPlus className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
        </div>
        <span className="text-xs font-semibold relative z-10">Добавить папку</span>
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

