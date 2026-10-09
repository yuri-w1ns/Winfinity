import { useState, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';

// Папки (данные и сохранение — в useAppStore) + UI-состояние открытой папки.
export function useFolders() {
    const { folders, setFolders, updateAllItems } = useAppStore(
        useShallow((s) => ({
            folders: s.folders,
            setFolders: s.setFolders,
            updateAllItems: s.updateAllItems,
        }))
    );

    const [openedFolder, setOpenedFolder] = useState(null);
    const [isEditingFolder, setIsEditingFolder] = useState(false);
    const [editedFolderName, setEditedFolderName] = useState('');
    const [editedFolderIcon, setEditedFolderIcon] = useState('');

    const handleAddFolder = useCallback((newFolder) => {
        setFolders(prevFolders => [...prevFolders, newFolder]);
    }, [setFolders]);

    const handleFolderClick = useCallback((folderId, draggedTaskId) => {
        if (draggedTaskId) return;

        const folder = folders.find(f => f.id === folderId);
        if (folder) {
            setOpenedFolder(folder);
            setEditedFolderName(folder.name);
            setEditedFolderIcon(folder.icon);
            setIsEditingFolder(false);
        }
    }, [folders]);

    const handleCloseFolder = useCallback(() => {
        setOpenedFolder(null);
        setIsEditingFolder(false);
        setEditedFolderName('');
        setEditedFolderIcon('');
    }, []);

    const handleStartEditFolder = useCallback(() => {
        setIsEditingFolder(true);
    }, []);

    const handleSaveFolder = useCallback(() => {
        if (!editedFolderName.trim()) {
            alert('Введите название папки');
            return;
        }

        setFolders(prevFolders =>
            prevFolders.map(f =>
                f.id === openedFolder.id
                    ? { ...f, name: editedFolderName.trim(), icon: editedFolderIcon || '📁' }
                    : f
            )
        );

        setOpenedFolder(prev => ({
            ...prev,
            name: editedFolderName.trim(),
            icon: editedFolderIcon || '📁'
        }));

        setIsEditingFolder(false);
    }, [openedFolder, editedFolderName, editedFolderIcon, setFolders]);

    const handleCancelEditFolder = useCallback(() => {
        if (!openedFolder) return;
        setEditedFolderName(openedFolder.name);
        setEditedFolderIcon(openedFolder.icon);
        setIsEditingFolder(false);
    }, [openedFolder]);

    const handleDeleteFolder = useCallback(() => {
        if (!openedFolder) return;

        const confirmDelete = window.confirm(`Удалить папку "${openedFolder.name}"?\n\nЗадачи из папки не будут удалены, они станут без папки.`);

        if (confirmDelete) {
            updateAllItems(item =>
                item.folder === openedFolder.id ? { ...item, folder: null } : item
            );

            setFolders(prevFolders => prevFolders.filter(f => f.id !== openedFolder.id));
            handleCloseFolder();
        }
    }, [openedFolder, handleCloseFolder, updateAllItems, setFolders]);

    return {
        folders,
        setFolders,
        openedFolder,
        setOpenedFolder,
        isEditingFolder,
        setIsEditingFolder,
        editedFolderName,
        setEditedFolderName,
        editedFolderIcon,
        setEditedFolderIcon,
        handleAddFolder,
        handleFolderClick,
        handleCloseFolder,
        handleStartEditFolder,
        handleSaveFolder,
        handleCancelEditFolder,
        handleDeleteFolder
    };
}
