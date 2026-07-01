import { useState, useCallback, useRef, useEffect } from 'react';

// Управляет только UI-состоянием, не связанным с навигацией:
// видимостью правой панели (папки) и перетаскиванием задач.
// Сам раздел (какой экран открыт) теперь хранится в URL через react-router.
export function useAppNavigation() {
    const [isRightPanelVisible, setIsRightPanelVisible] = useState(false);
    const [draggedTaskId, setDraggedTaskId] = useState(null);

    const rightPanelTimeout = useRef(null);

    // Cleanup таймеров при размонтировании
    useEffect(() => {
        return () => {
            if (rightPanelTimeout.current) {
                clearTimeout(rightPanelTimeout.current);
            }
        };
    }, []);

    // Handlers для правой панели
    const handleRightPanelEnter = useCallback(() => {
        if (rightPanelTimeout.current) {
            clearTimeout(rightPanelTimeout.current);
            rightPanelTimeout.current = null;
        }
        setIsRightPanelVisible(true);
    }, []);

    const handleRightPanelLeave = useCallback(() => {
        if (draggedTaskId) return;

        if (rightPanelTimeout.current) {
            clearTimeout(rightPanelTimeout.current);
        }

        rightPanelTimeout.current = setTimeout(() => {
            setIsRightPanelVisible(false);
            rightPanelTimeout.current = null;
        }, 400);
    }, [draggedTaskId]);

    const handleDragStart = useCallback((taskId) => {
        setDraggedTaskId(taskId);
        setIsRightPanelVisible(true);
    }, []);

    const handleDragEnd = useCallback(() => {
        setDraggedTaskId(null);

        if (rightPanelTimeout.current) {
            clearTimeout(rightPanelTimeout.current);
        }

        rightPanelTimeout.current = setTimeout(() => {
            setIsRightPanelVisible(false);
            rightPanelTimeout.current = null;
        }, 500);
    }, []);

    return {
        isRightPanelVisible,
        setIsRightPanelVisible,
        draggedTaskId,
        handleRightPanelEnter,
        handleRightPanelLeave,
        handleDragStart,
        handleDragEnd
    };
}
