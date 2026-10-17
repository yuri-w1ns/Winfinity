import { useState, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';

// Папки (данные и сохранение — в useAppStore) + какая папка сейчас открыта.
// Переименование и удаление живут в самом FolderModal.
export function useFolders() {
    const { folders, setFolders } = useAppStore(
        useShallow((s) => ({ folders: s.folders, setFolders: s.setFolders }))
    );

    // Храним id, а не копию папки: после переименования окно сразу видит
    // новое название, а после удаления папки само закрывается.
    const [openedFolderId, setOpenedFolderId] = useState(null);
    const openedFolder = folders.find(f => f.id === openedFolderId) ?? null;

    const handleAddFolder = useCallback((newFolder) => {
        setFolders(prevFolders => [...prevFolders, newFolder]);
    }, [setFolders]);

    const handleFolderClick = useCallback((folderId, draggedTaskId) => {
        if (draggedTaskId) return;
        setOpenedFolderId(folderId);
    }, []);

    const handleCloseFolder = useCallback(() => setOpenedFolderId(null), []);

    return { folders, openedFolder, handleAddFolder, handleFolderClick, handleCloseFolder };
}
