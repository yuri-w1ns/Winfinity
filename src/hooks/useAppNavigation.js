import { useState, useCallback, useRef, useEffect } from 'react';

export function useAppNavigation() {
    const [activeView, setActiveView] = useState('tasks');
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [isRightPanelVisible, setIsRightPanelVisible] = useState(false);
    const [draggedTaskId, setDraggedTaskId] = useState(null);

    const rightPanelTimeout = useRef(null);
    const transitionTimeout = useRef(null);

    // Cleanup таймеров при размонтировании
    useEffect(() => {
        return () => {
            if (rightPanelTimeout.current) {
                clearTimeout(rightPanelTimeout.current);
            }
            if (transitionTimeout.current) {
                clearTimeout(transitionTimeout.current);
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

    // Плавная смена view
    const handleViewChange = useCallback((newView) => {
        if (newView === activeView || isTransitioning) return;

        setIsTransitioning(true);

        if (transitionTimeout.current) {
            clearTimeout(transitionTimeout.current);
        }

        transitionTimeout.current = setTimeout(() => {
            setActiveView(newView);
            transitionTimeout.current = setTimeout(() => {
                setIsTransitioning(false);
                transitionTimeout.current = null;
            }, 50);
        }, 200);
    }, [activeView, isTransitioning]);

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
        activeView,
        isTransitioning,
        isRightPanelVisible,
        setIsRightPanelVisible,
        draggedTaskId,
        handleRightPanelEnter,
        handleRightPanelLeave,
        handleViewChange,
        handleDragStart,
        handleDragEnd
    };
}
