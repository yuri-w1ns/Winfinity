import { useState, useMemo } from 'react';
import { TITLE_MAX_LENGTH } from '../lib/gameRules';
import { IconEdit, IconTrash, IconClose, IconCheck, IconPlus } from './Icons';
import { plural } from '../lib/plural';
import Modal from './ui/Modal';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import { confirmDialog } from '../lib/dialog';

const FOLDER_PRESET_ICONS = ['📁', '💼', '🚀', '📚', '🎯', '⭐', '💡', '🎨', '💻', '🎮', '🏠', '❤️', '🔥', '⚡'];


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
    folder,
    onClose,
    tasks,
    goals,
    onToggleTask,
    onRemoveFromFolder,
    onToggleSubtask,
    onAddSubtask,
    onDeleteSubtask
}) {
    const { setFolders, updateAllItems } = useAppStore(
        useShallow((s) => ({ setFolders: s.setFolders, updateAllItems: s.updateAllItems }))
    );
    const [addingSubtaskId, setAddingSubtaskId] = useState(null);
    const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
    // Черновик переименования. Окно получает key={folder.id}, поэтому
    // при открытии другой папки черновик начинается заново.
    const [isEditing, setIsEditing] = useState(false);
    const [draftName, setDraftName] = useState(folder?.name ?? '');
    const [draftIcon, setDraftIcon] = useState(folder?.icon ?? '');

    // Получаем задачи из открытой папки (все типы)
    const folderTasks = useMemo(() => {
        if (!folder) return [];
        return [
            ...tasks.filter(task => task.folder === folder.id),
            ...goals.filter(goal => goal.folder === folder.id)
        ];
    }, [folder, tasks, goals]);

    if (!folder) return null;

    const startEdit = () => {
        setDraftName(folder.name);
        setDraftIcon(folder.icon);
        setIsEditing(true);
    };

    const cancelEdit = () => setIsEditing(false);

    const saveEdit = () => {
        const name = draftName.trim();
        if (!name) return; // кнопка «Сохранить» и так неактивна без названия
        setFolders(prev => prev.map(f => (f.id === folder.id ? { ...f, name, icon: draftIcon || '📁' } : f)));
        setIsEditing(false);
    };

    const deleteFolder = async () => {
        const ok = await confirmDialog({
            title: `Удалить папку «${folder.name}»?`,
            message: 'Задачи из папки останутся, просто будут без папки.',
            confirmText: 'Удалить',
            danger: true,
        });
        if (!ok) return;
        updateAllItems(item => (item.folder === folder.id ? { ...item, folder: null } : item));
        setFolders(prev => prev.filter(f => f.id !== folder.id));
        onClose();
    };

    const handleCreateSubtask = (taskId) => {
        if (newSubtaskTitle.trim() && onAddSubtask) {
            onAddSubtask(taskId, newSubtaskTitle.trim());
            setNewSubtaskTitle('');
            setAddingSubtaskId(null);
        }
    };

    return (
        <Modal onClose={onClose} label="Папка" className="w-full max-w-2xl max-h-[85dvh] flex flex-col overflow-hidden bg-white/[0.97] rounded-3xl border border-white/95 shadow-[0_25px_70px_rgba(0,0,0,0.3)]">
            {/* Заголовок */}
            <div className="px-4 py-4 sm:px-8 sm:py-6 border-b border-gray-200/60 flex-shrink-0">
                <div className="flex items-center justify-between">
                    {isEditing ? (
                        <div className="flex flex-col gap-3 flex-1 min-w-0">
                            {/* flex-wrap: на узком экране кнопки уходят на свою строку,
                                а не сжимают поле названия до нуля */}
                            <div className="flex flex-wrap items-center gap-3">
                                <input
                                    type="text"
                                    value={draftIcon}
                                    onChange={(e) => setDraftIcon(extractSingleEmoji(e.target.value) || '📁')}
                                    onFocus={(e) => e.target.select()}
                                    placeholder="📁"
                                    className="w-14 h-14 text-3xl text-center bg-brand-50 border-2 border-brand-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand-500 transition-all cursor-pointer"
                                    title="Нажми, чтобы сменить эмодзи"
                                />
                                <div className="flex-1 min-w-0 basis-40">
                                    <input
                                        type="text"
                                        value={draftName}
                                        onChange={(e) => setDraftName(e.target.value)}
                                        maxLength={TITLE_MAX_LENGTH}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') saveEdit();
                                            if (e.key === 'Escape') {
                                                e.preventDefault();
                                                cancelEdit();
                                            }
                                        }}
                                        className="w-full text-xl font-bold text-gray-800 border-b-2 border-brand-300 focus:outline-none focus:border-brand-500 bg-transparent px-2 py-1"
                                        placeholder="Название папки"
                                        autoFocus
                                    />
                                </div>
                                <div className="flex gap-2 w-full sm:w-auto">
                                    <button
                                        type="button"
                                        onClick={saveEdit}
                                        disabled={!draftName.trim()}
                                        className="flex-1 sm:flex-none px-4 py-2 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 disabled:bg-gray-200 disabled:text-gray-400 transition-colors shadow-sm"
                                    >
                                        Сохранить
                                    </button>
                                    <button
                                        type="button"
                                        onClick={cancelEdit}
                                        className="flex-1 sm:flex-none px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-200 transition-colors"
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
                                        onClick={() => setDraftIcon(icon)}
                                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg transition-all ${
                                            draftIcon === icon
                                                ? 'bg-brand-100 border-2 border-brand-500 scale-105'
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
                                <div className="w-14 h-14 rounded-2xl bg-brand-100 flex items-center justify-center text-3xl border border-brand-200 shadow-sm">
                                    {folder.icon}
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-gray-800">{folder.name}</h3>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        {folderTasks.length} {plural(folderTasks.length, 'задача', 'задачи', 'задач')}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={startEdit}
                                    className="w-9 h-9 rounded-xl hover:bg-brand-100 flex items-center justify-center transition-colors group text-gray-500 hover:text-brand-600"
                                    title="Редактировать папку"
                                >
                                    <IconEdit className="w-4 h-4" />
                                </button>

                                <button
                                    type="button"
                                    onClick={deleteFolder}
                                    className="w-9 h-9 rounded-xl hover:bg-red-100 flex items-center justify-center transition-colors group text-gray-500 hover:text-red-600"
                                    title="Удалить папку"
                                >
                                    <IconTrash className="w-4 h-4" />
                                </button>

                                <button
                                    type="button"
                                    onClick={onClose}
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
                                            onClick={() => onToggleTask(task.id)}
                                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                                                task.completed
                                                    ? 'bg-brand-600 border-brand-600 text-white'
                                                    : 'border-gray-300 hover:border-brand-400'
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
                                                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-all"
                                                title="Добавить подзадачу"
                                            >
                                                <IconPlus className="w-4 h-4" />
                                            </button>
                                        )}

                                        {/* Кнопка извлечения из папки */}
                                        <button
                                            type="button"
                                            onClick={() => onRemoveFromFolder(task.id)}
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
                                                            className="h-full bg-brand-500 rounded-full transition-all duration-300"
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
                                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-gray-50/80 hover:bg-brand-50/50 transition-colors group/sub"
                                                >
                                                    <div className="flex items-center gap-2 flex-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => onToggleSubtask && onToggleSubtask(task.id, sub.id)}
                                                            className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${
                                                                sub.completed
                                                                    ? 'bg-brand-500 border-brand-500 text-white'
                                                                    : 'border-gray-300 hover:border-brand-400'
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
                                                            className="mouse:opacity-0 mouse:group-hover/sub:opacity-100 text-gray-400 hover:text-red-500 transition-opacity p-0.5"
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
                                                                e.preventDefault();
                                                                setAddingSubtaskId(null);
                                                            }
                                                        }}
                                                        placeholder="Название подзадачи..."
                                                        className="flex-1 px-3 py-1 text-xs bg-white border border-brand-300 rounded-lg outline-none focus:ring-1 focus:ring-brand-400"
                                                        autoFocus
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCreateSubtask(task.id)}
                                                        className="px-2.5 py-1 bg-brand-600 text-white text-xs font-semibold rounded-lg hover:bg-brand-700 transition-colors"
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
                        <div className="text-6xl mb-4 opacity-30">{folder.icon}</div>
                        <p className="text-gray-500 font-semibold text-base">Папка пуста</p>
                        <p className="text-gray-400 text-xs mt-1">
                            <span className="mouse:hidden">Открой задачу и выбери папку в поле «Папка»</span>
                            <span className="hidden mouse:inline">Перетащи задачу на папку или выбери папку в форме задачи</span>
                        </p>
                    </div>
                )}
            </div>
        </Modal>
    );
}

