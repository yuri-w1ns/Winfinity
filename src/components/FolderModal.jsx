import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { IconEdit, IconTrash, IconClose, IconCheck, IconPlus } from './Icons';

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

export default function FolderModal({
    openedFolder,
    tasks,
    goals,
    plans,
    isEditingFolder,
    editedFolderName,
    editedFolderIcon,
    setEditedFolderName,
    setEditedFolderIcon,
    handleSaveFolder,
    handleCancelEditFolder,
    handleStartEditFolder,
    handleDeleteFolder,
    handleCloseFolder,
    handleToggleTaskInFolder,
    handleRemoveFromFolder,
    onToggleSubtask,
    onAddSubtask,
    onEditSubtask,
    onDeleteSubtask
}) {
    const [addingSubtaskId, setAddingSubtaskId] = useState(null);
    const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
    const [charWarning, setCharWarning] = useState(false);

    // Получаем задачи из открытой папки (все типы)
    const folderTasks = useMemo(() => {
        if (!openedFolder) return [];
        return [
            ...tasks.filter(task => task.folder === openedFolder.id),
            ...goals.filter(goal => goal.folder === openedFolder.id),
            ...plans.filter(plan => plan.folder === openedFolder.id)
        ];
    }, [openedFolder, tasks, goals, plans]);

    if (!openedFolder) return null;

    const handleNameChange = (e) => {
        const val = e.target.value;
        if (FORBIDDEN_CHARS_REGEX.test(val)) {
            setCharWarning(true);
            setTimeout(() => setCharWarning(false), 2500);
            setEditedFolderName(val.replace(FORBIDDEN_CHARS_REGEX, ''));
        } else {
            setEditedFolderName(val);
        }
    };

    const handleCreateSubtask = (taskId) => {
        if (newSubtaskTitle.trim() && onAddSubtask) {
            onAddSubtask(taskId, newSubtaskTitle.trim());
            setNewSubtaskTitle('');
            setAddingSubtaskId(null);
        }
    };

    return createPortal(
        <div
            className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[9999] p-4 sm:p-6"
            onClick={handleCloseFolder}
            style={{ animation: 'modalFadeIn 0.25s ease-out' }}
        >
            <div
                className="w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
                style={{
                    background: 'rgba(255, 255, 255, 0.97)',
                    borderRadius: '24px',
                    border: '1px solid rgba(255, 255, 255, 0.95)',
                    boxShadow: '0 25px 70px rgba(0, 0, 0, 0.3)',
                    animation: 'modalSlideIn 0.25s ease-out'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Заголовок */}
                <div className="px-4 py-4 sm:px-8 sm:py-6 border-b border-gray-200/60 flex-shrink-0">
                    <div className="flex items-center justify-between">
                        {isEditingFolder ? (
                            <div className="flex flex-col gap-3 flex-1">
                                <div className="flex items-center gap-4">
                                    <input
                                        type="text"
                                        value={editedFolderIcon}
                                        onChange={(e) => setEditedFolderIcon(extractSingleEmoji(e.target.value) || '📁')}
                                        onFocus={(e) => e.target.select()}
                                        placeholder="📁"
                                        className="w-14 h-14 text-3xl text-center bg-purple-50 border-2 border-purple-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all cursor-pointer"
                                        title="Нажмите чтобы изменить эмодзи"
                                    />
                                    <div className="flex-1">
                                        <input
                                            type="text"
                                            value={editedFolderName}
                                            onChange={handleNameChange}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleSaveFolder();
                                                if (e.key === 'Escape') handleCancelEditFolder();
                                            }}
                                            className="w-full text-xl font-bold text-gray-800 border-b-2 border-purple-300 focus:outline-none focus:border-purple-500 bg-transparent px-2 py-1"
                                            placeholder="Название папки"
                                            autoFocus
                                        />
                                        {charWarning && (
                                            <div className="text-xs text-amber-700 mt-1">
                                                ⚠️ Спецсимволы исключены
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={handleSaveFolder}
                                            className="px-4 py-2 bg-purple-600 text-white text-sm font-semibold rounded-xl hover:bg-purple-700 transition-colors shadow-sm"
                                        >
                                            Сохранить
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCancelEditFolder}
                                            className="px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-200 transition-colors"
                                        >
                                            Отмена
                                        </button>
                                    </div>
                                </div>

                                {/* Пресеты иконок при редактировании */}
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {FOLDER_PRESET_ICONS.map((icon, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => setEditedFolderIcon(icon)}
                                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg transition-all ${
                                                editedFolderIcon === icon
                                                    ? 'bg-purple-100 border-2 border-purple-500 scale-105'
                                                    : 'bg-gray-100 hover:bg-gray-200 border border-transparent'
                                            }`}
                                        >
                                            {icon}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center text-3xl border border-purple-200 shadow-sm">
                                        {openedFolder.icon}
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-800">{openedFolder.name}</h3>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            {folderTasks.length} {folderTasks.length === 1 ? 'задача' : folderTasks.length < 5 ? 'задачи' : 'задач'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleStartEditFolder}
                                        className="w-9 h-9 rounded-xl hover:bg-purple-100 flex items-center justify-center transition-colors group text-gray-500 hover:text-purple-600"
                                        title="Редактировать папку"
                                    >
                                        <IconEdit className="w-4 h-4" />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleDeleteFolder}
                                        className="w-9 h-9 rounded-xl hover:bg-red-100 flex items-center justify-center transition-colors group text-gray-500 hover:text-red-600"
                                        title="Удалить папку"
                                    >
                                        <IconTrash className="w-4 h-4" />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleCloseFolder}
                                        className="w-9 h-9 rounded-xl hover:bg-gray-100 flex items-center justify-center transition-colors text-gray-500"
                                        title="Закрыть"
                                    >
                                        <IconClose className="w-5 h-5" />
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Содержимое папки с полной поддержкой подзадач */}
                <div className="px-4 py-4 sm:px-8 sm:py-6 overflow-y-auto flex-1 custom-scrollbar">
                    {folderTasks.length > 0 ? (
                        <div className="space-y-3">
                            {folderTasks.map((task, index) => {
                                const subtasks = task.subtasks || [];
                                const completedSubsCount = subtasks.filter(s => s.completed).length;
                                const isAdding = addingSubtaskId === task.id;

                                return (
                                    <div
                                        key={task.id}
                                        className="p-4 bg-white/70 rounded-2xl border border-gray-200/70 hover:shadow-md transition-all space-y-2.5"
                                        style={{
                                            animation: `itemSlideIn 0.25s ease-out ${index * 0.04}s both`
                                        }}
                                    >
                                        {/* Верхняя строка задачи */}
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleTaskInFolder(task.id)}
                                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                                                    task.completed
                                                        ? 'bg-purple-600 border-purple-600 text-white'
                                                        : 'border-gray-300 hover:border-purple-400 hover:scale-110'
                                                }`}
                                            >
                                                {task.completed && (
                                                    <IconCheck className="w-3 h-3 text-white" />
                                                )}
                                            </button>

                                            <span className="text-2xl flex-shrink-0">
                                                {task.icon || '📝'}
                                            </span>

                                            <span
                                                className={`flex-1 text-base font-medium ${
                                                    task.completed
                                                        ? 'text-gray-400 line-through'
                                                        : 'text-gray-800'
                                                }`}
                                            >
                                                {task.title}
                                            </span>

                                            {/* Кнопка добавления подзадачи в папке */}
                                            {!task.completed && (
                                                <button
                                                    type="button"
                                                    onClick={() => setAddingSubtaskId(isAdding ? null : task.id)}
                                                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-all"
                                                    title="Добавить подзадачу"
                                                >
                                                    <IconPlus className="w-4 h-4" />
                                                </button>
                                            )}

                                            {/* Кнопка извлечения из папки */}
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveFromFolder(task.id)}
                                                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                title="Убрать из папки"
                                            >
                                                <IconClose className="w-4 h-4" />
                                            </button>
                                        </div>

                                        {/* Секция подзадач для задачи в папке */}
                                        {(subtasks.length > 0 || isAdding) && (
                                            <div className="pl-8 pt-1 border-t border-gray-100/80 space-y-1.5">
                                                {/* Индикатор выполнения подзадач */}
                                                {subtasks.length > 0 && (
                                                    <div className="flex items-center gap-2 pb-1">
                                                        <div className="flex-1 h-1.5 bg-gray-200/80 rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full bg-purple-500 rounded-full transition-all duration-300"
                                                                style={{ width: `${(completedSubsCount / subtasks.length) * 100}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-[11px] font-semibold text-gray-500">
                                                            {completedSubsCount}/{subtasks.length} подзадач
                                                        </span>
                                                    </div>
                                                )}

                                                {/* Список самих подзадач */}
                                                {subtasks.map((sub) => (
                                                    <div
                                                        key={sub.id}
                                                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-gray-50/80 hover:bg-purple-50/50 transition-colors group/sub"
                                                    >
                                                        <div className="flex items-center gap-2 flex-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => onToggleSubtask && onToggleSubtask(task.id, sub.id)}
                                                                className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${
                                                                    sub.completed
                                                                        ? 'bg-purple-500 border-purple-500 text-white'
                                                                        : 'border-gray-300 hover:border-purple-400'
                                                                }`}
                                                            >
                                                                {sub.completed && <IconCheck className="w-2.5 h-2.5" />}
                                                            </button>
                                                            <span className={`text-xs ${sub.completed ? 'text-gray-400 line-through' : 'text-gray-700 font-medium'}`}>
                                                                {sub.title}
                                                            </span>
                                                        </div>

                                                        {onDeleteSubtask && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onDeleteSubtask(task.id, sub.id)}
                                                                className="opacity-0 group-hover/sub:opacity-100 text-gray-400 hover:text-red-500 transition-opacity p-0.5"
                                                                title="Удалить подзадачу"
                                                            >
                                                                <IconClose className="w-3 h-3" />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}

                                                {/* Поле добавления подзадачи */}
                                                {isAdding && (
                                                    <div className="flex items-center gap-2 pt-1">
                                                        <input
                                                            type="text"
                                                            value={newSubtaskTitle}
                                                            onChange={(e) => setNewSubtaskTitle(e.target.value)}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    e.preventDefault();
                                                                    handleCreateSubtask(task.id);
                                                                }
                                                                if (e.key === 'Escape') {
                                                                    setAddingSubtaskId(null);
                                                                }
                                                            }}
                                                            placeholder="Название подзадачи..."
                                                            className="flex-1 px-3 py-1 text-xs bg-white border border-purple-300 rounded-lg outline-none focus:ring-1 focus:ring-purple-400"
                                                            autoFocus
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCreateSubtask(task.id)}
                                                            className="px-2.5 py-1 bg-purple-600 text-white text-xs font-semibold rounded-lg hover:bg-purple-700 transition-colors"
                                                        >
                                                            ОК
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setAddingSubtaskId(null)}
                                                            className="px-2 py-1 text-gray-400 hover:text-gray-600 text-xs"
                                                        >
                                                            ✕
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-16 text-center">
                            <div className="text-6xl mb-4 opacity-30">{openedFolder.icon}</div>
                            <p className="text-gray-500 font-semibold text-base">Папка пуста</p>
                            <p className="text-gray-400 text-xs mt-1">Перетащите задачи в эту папку</p>
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
}

