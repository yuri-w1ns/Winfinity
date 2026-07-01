import { useState, useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';

export function useFolders(setTasks, setGoals, setPlans) {
    const [folders, setFolders] = useLocalStorage('winfinity_folders', [
        { id: 'work', name: 'Работа', icon: '💼' },
        { id: 'personal', name: 'Личное', icon: '🏠' },
        { id: 'health', name: 'Здоровье', icon: '❤️' }
    ]);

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
            setTasks(prevTasks =>
                prevTasks.map(task =>
                    task.folder === openedFolder.id ? { ...task, folder: null } : task
                )
            );
            setGoals(prevGoals =>
                prevGoals.map(goal =>
                    goal.folder === openedFolder.id ? { ...goal, folder: null } : goal
                )
            );
            setPlans(prevPlans =>
                prevPlans.map(plan =>
                    plan.folder === openedFolder.id ? { ...plan, folder: null } : plan
                )
            );

            setFolders(prevFolders => prevFolders.filter(f => f.id !== openedFolder.id));
            handleCloseFolder();
        }
    }, [openedFolder, handleCloseFolder, setTasks, setGoals, setPlans, setFolders]);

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
