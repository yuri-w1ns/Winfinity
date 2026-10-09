import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthProvider';
import { folderToRow, rowToFolder, syncCollection } from '../lib/dbSync';
import { readJSON, writeJSON, GUEST_KEYS } from '../lib/localStore';

export function useFolders(setTasks, setGoals, setPlans) {
    const { user } = useAuth();
    // Гость (или нет Supabase) — папки живут только в localStorage.
    const isLocal = !supabase || Boolean(user?.isDemo);

    const [folders, setFoldersState] = useState([]);
    const foldersRef = useRef(folders);
    foldersRef.current = folders;

    // Загрузка папок из базы при входе.
    useEffect(() => {
        if (!user) {
            setFoldersState([]);
            return;
        }
        if (isLocal) {
            const saved = readJSON(GUEST_KEYS.folders, []);
            setFoldersState(Array.isArray(saved) ? saved : []);
            return;
        }
        let cancelled = false;
        (async () => {
            const { data, error } = await supabase
                .from('folders')
                .select('*')
                .order('created_at', { ascending: true });
            if (error) {
                console.error('Ошибка загрузки папок:', error.message);
                return;
            }
            if (!cancelled) {
                const loadedFolders = (data || []).map(rowToFolder);
                try {
                    const savedOrderStr = localStorage.getItem(`winfinity_folder_order_${user.id}`);
                    if (savedOrderStr) {
                        const savedOrder = JSON.parse(savedOrderStr);
                        if (Array.isArray(savedOrder)) {
                            loadedFolders.sort((a, b) => {
                                const idxA = savedOrder.indexOf(a.id);
                                const idxB = savedOrder.indexOf(b.id);
                                if (idxA === -1 && idxB === -1) return 0;
                                if (idxA === -1) return 1;
                                if (idxB === -1) return -1;
                                return idxA - idxB;
                            });
                        }
                    }
                } catch {
                    // ignore
                }
                setFoldersState(loadedFolders);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [user, isLocal]);

    // Сеттер-обёртка: локальное состояние + сохранение разницы в базу.
    const setFolders = useCallback((valueOrFn) => {
        const prev = foldersRef.current;
        const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
        foldersRef.current = next;
        setFoldersState(next);
        if (!user) return;
        if (isLocal) {
            writeJSON(GUEST_KEYS.folders, next);
            return;
        }
        // Порядок папок пока хранится локально (в базе нет колонки порядка).
        writeJSON(`winfinity_folder_order_${user.id}`, next.map(f => f.id));
        syncCollection('folders', prev, next, (f) => folderToRow(f, user.id));
    }, [user, isLocal]);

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
