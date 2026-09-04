import { useMemo } from 'react';
import { IconEdit, IconTrash, IconClose, IconCheck } from './Icons';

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
    handleRemoveFromFolder
}) {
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

    return (
        <div
            className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-[2000] p-6"
            onClick={handleCloseFolder}
            style={{
                animation: 'modalFadeIn 0.3s ease-out'
            }}
        >
            <div
                className="w-full max-w-2xl max-h-[80vh] overflow-hidden"
                style={{
                    background: 'rgba(255, 255, 255, 0.95)',
                    borderRadius: '24px',
                    border: '1px solid rgba(255, 255, 255, 0.9)',
                    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
                    animation: 'modalSlideIn 0.3s ease-out'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Заголовок */}
                <div className="px-8 py-6 border-b border-gray-200/50">
                    <div className="flex items-center justify-between">
                        {isEditingFolder ? (
                            <div className="flex items-center gap-4 flex-1">
                                <input
                                    type="text"
                                    value={editedFolderIcon}
                                    onChange={(e) => setEditedFolderIcon(e.target.value.slice(0, 2))}
                                    placeholder="📁"
                                    className="w-16 h-16 text-4xl text-center bg-purple-50 border-2 border-purple-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                                    title="Нажмите Win+. для выбора эмодзи"
                                />
                                <div className="flex-1">
                                    <input
                                        type="text"
                                        value={editedFolderName}
                                        onChange={(e) => setEditedFolderName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleSaveFolder();
                                            if (e.key === 'Escape') handleCancelEditFolder();
                                        }}
                                        className="w-full text-2xl font-bold text-gray-800 border-b-2 border-purple-300 focus:outline-none focus:border-purple-500 bg-transparent px-2 py-1"
                                        autoFocus
                                    />
                                    <div className="flex gap-2 mt-3">
                                        <button
                                            onClick={handleSaveFolder}
                                            className="px-4 py-1.5 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors"
                                        >
                                            Сохранить
                                        </button>
                                        <button
                                            onClick={handleCancelEditFolder}
                                            className="px-4 py-1.5 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                                        >
                                            Отмена
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 rounded-2xl bg-purple-100 flex items-center justify-center text-4xl border-2 border-purple-200">
                                        {openedFolder.icon}
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-bold text-gray-800">{openedFolder.name}</h3>
                                        <p className="text-sm text-gray-500 mt-1">
                                            {folderTasks.length} {folderTasks.length === 1 ? 'задача' : folderTasks.length < 5 ? 'задачи' : 'задач'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleStartEditFolder}
                                        className="w-10 h-10 rounded-xl hover:bg-purple-100 flex items-center justify-center transition-colors group"
                                        title="Редактировать папку"
                                    >
                                        <IconEdit className="w-5 h-5 text-gray-500 group-hover:text-purple-600" />
                                    </button>

                                    <button
                                        onClick={handleDeleteFolder}
                                        className="w-10 h-10 rounded-xl hover:bg-red-100 flex items-center justify-center transition-colors group"
                                        title="Удалить папку"
                                    >
                                        <IconTrash className="w-5 h-5 text-gray-500 group-hover:text-red-600" />
                                    </button>

                                    <button
                                        onClick={handleCloseFolder}
                                        className="w-10 h-10 rounded-xl hover:bg-gray-100 flex items-center justify-center transition-colors"
                                        title="Закрыть"
                                    >
                                        <IconClose className="w-5 h-5 text-gray-500" />
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Содержимое папки */}
                <div className="px-8 py-6 overflow-y-auto max-h-[60vh] custom-scrollbar">
                    {folderTasks.length > 0 ? (
                        <div className="space-y-3">
                            {folderTasks.map((task, index) => (
                                <div
                                    key={task.id}
                                    className="group p-4 bg-white/60 rounded-xl border border-gray-200/50 hover:shadow-md transition-all"
                                    style={{
                                        animation: `itemSlideIn 0.3s ease-out ${index * 0.05}s both`
                                    }}
                                >
                                    <div className="flex items-center gap-3">
                                        <button
                                            onClick={() => handleToggleTaskInFolder(task.id)}
                                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${task.completed
                                                ? 'bg-purple-400 border-purple-400'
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
                                            className={`flex-1 text-base ${task.completed
                                                ? 'text-gray-400 line-through'
                                                : 'text-gray-700'
                                                }`}
                                        >
                                            {task.title}
                                        </span>

                                        <button
                                            onClick={() => handleRemoveFromFolder(task.id)}
                                            className="opacity-0 group-hover:opacity-100 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                            title="Убрать из папки"
                                        >
                                            <IconClose className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-16 text-center">
                            <div className="text-6xl mb-4 opacity-30">{openedFolder.icon}</div>
                            <p className="text-gray-400 text-base">Папка пуста</p>
                            <p className="text-gray-300 text-sm mt-2">Перетащите задачи в эту папку</p>
                        </div>
                    )}
                </div>
                <style jsx>{`
          @keyframes modalFadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
          @keyframes modalSlideIn { 0% { opacity: 0; transform: translateY(-30px) scale(0.95); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
          @keyframes itemSlideIn { 0% { opacity: 0; transform: translateX(-10px); } 100% { opacity: 1; transform: translateX(0); } }
          .custom-scrollbar::-webkit-scrollbar { width: 8px; }
          .custom-scrollbar::-webkit-scrollbar-track { background: rgba(0, 0, 0, 0.05); border-radius: 10px; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(168, 85, 247, 0.3); border-radius: 10px; }
        `}</style>
            </div>
        </div>
    );
}
