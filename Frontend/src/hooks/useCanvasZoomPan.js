import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Custom hook for cursor-centered wheel zoom, mouse drag pan, and zoom controls.
 *
 * @param {Object} options
 * @param {React.RefObject} options.containerRef - Ref to viewer canvas container element
 * @param {Array} [options.resetDeps=[]] - Dependencies that trigger wheel listener re-attachment (e.g. [activeId])
 * @param {boolean} [options.enableKeyboardShortcuts=false] - Whether to listen to +, -, 0 keys
 * @param {string} [options.ignoreMousedownSelector='button'] - Selector of elements that should not trigger pan drag
 * @returns {{
 *   zoom: number,
 *   pan: { x: number, y: number },
 *   isDragging: boolean,
 *   setZoom: React.Dispatch<React.SetStateAction<number>>,
 *   setPan: React.Dispatch<React.SetStateAction<{ x: number, y: number }>>,
 *   handleZoomIn: () => void,
 *   handleZoomOut: () => void,
 *   handleResetZoom: () => void,
 *   handleMouseDownPan: (e: React.MouseEvent) => void,
 *   handleCanvasDoubleClick: (e: React.MouseEvent) => void
 * }}
 */
export function useCanvasZoomPan({
    containerRef,
    resetDeps = [],
    enableKeyboardShortcuts = false,
    ignoreMousedownSelector = 'button, .viewer-zoom-toolbar, .reviewer-zoom-toolbar',
}) {
    const [zoom, setZoom] = useState(100);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);

    const zoomRef = useRef(100);
    const panRef = useRef({ x: 0, y: 0 });
    const isDraggingRef = useRef(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
    const panStartRef = useRef({ x: 0, y: 0 });

    useEffect(() => {
        zoomRef.current = zoom;
        panRef.current = pan;
    }, [zoom, pan]);

    const handleZoomIn = useCallback(() => {
        setZoom((prevZoom) => {
            const newZoom = Math.min(800, Math.round(prevZoom * 1.25));
            const scaleRatio = newZoom / prevZoom;
            setPan((prevPan) => {
                const nextPan = {
                    x: Math.round(prevPan.x * scaleRatio),
                    y: Math.round(prevPan.y * scaleRatio),
                };
                panRef.current = nextPan;
                return nextPan;
            });
            zoomRef.current = newZoom;
            return newZoom;
        });
    }, []);

    const handleZoomOut = useCallback(() => {
        setZoom((prevZoom) => {
            const newZoom = Math.max(30, Math.round(prevZoom / 1.25));
            const scaleRatio = newZoom / prevZoom;
            setPan((prevPan) => {
                const nextPan = {
                    x: Math.round(prevPan.x * scaleRatio),
                    y: Math.round(prevPan.y * scaleRatio),
                };
                panRef.current = nextPan;
                return nextPan;
            });
            zoomRef.current = newZoom;
            return newZoom;
        });
    }, []);

    const handleResetZoom = useCallback(() => {
        setZoom(100);
        setPan({ x: 0, y: 0 });
        zoomRef.current = 100;
        panRef.current = { x: 0, y: 0 };
    }, []);

    // Non-passive wheel event listener to support smooth cursor-centered zoom & trackpad pinch
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleWheel = (e) => {
            e.preventDefault();
            e.stopPropagation();

            const rect = container.getBoundingClientRect();
            const mouseX = e.clientX - (rect.left + rect.width / 2);
            const mouseY = e.clientY - (rect.top + rect.height / 2);

            const currentZoom = zoomRef.current;
            const currentPan = panRef.current;

            const zoomDelta = -e.deltaY;
            const clampedDelta = Math.max(-180, Math.min(180, zoomDelta));
            const factor = Math.exp(clampedDelta * 0.002);

            const newZoom = Math.max(30, Math.min(800, Math.round(currentZoom * factor)));
            if (newZoom === currentZoom) return;

            const scaleRatio = newZoom / currentZoom;

            const newPan = {
                x: Math.round(mouseX - (mouseX - currentPan.x) * scaleRatio),
                y: Math.round(mouseY - (mouseY - currentPan.y) * scaleRatio),
            };

            zoomRef.current = newZoom;
            panRef.current = newPan;
            setZoom(newZoom);
            setPan(newPan);
        };

        container.addEventListener('wheel', handleWheel, { passive: false });
        return () => {
            container.removeEventListener('wheel', handleWheel);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [containerRef, ...resetDeps]);

    // Pan via Mouse Dragging
    const handleMouseDownPan = useCallback((e) => {
        if (e.button !== 0 && e.button !== 1) return;
        if (ignoreMousedownSelector && e.target.closest(ignoreMousedownSelector)) return;

        e.preventDefault();
        isDraggingRef.current = true;
        setIsDragging(true);
        dragStartRef.current = { x: e.clientX, y: e.clientY };
        panStartRef.current = { ...panRef.current };
    }, [ignoreMousedownSelector]);

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isDraggingRef.current) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            const newPan = {
                x: panStartRef.current.x + dx,
                y: panStartRef.current.y + dy,
            };
            panRef.current = newPan;
            setPan(newPan);
        };

        const handleMouseUp = () => {
            if (isDraggingRef.current) {
                isDraggingRef.current = false;
                setIsDragging(false);
            }
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, []);

    const handleCanvasDoubleClick = useCallback((e) => {
        if (ignoreMousedownSelector && e.target.closest(ignoreMousedownSelector)) return;
        handleResetZoom();
    }, [ignoreMousedownSelector, handleResetZoom]);

    // Keyboard shortcuts (+, -, 0) when enabled and not focused in an input/textarea
    useEffect(() => {
        if (!enableKeyboardShortcuts) return;

        const handleKeyDown = (e) => {
            const isEditing = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) ||
                document.activeElement?.isContentEditable;
            if (isEditing) return;

            if (e.key === '+' || e.key === '=') {
                e.preventDefault();
                handleZoomIn();
            } else if (e.key === '-' || e.key === '_') {
                e.preventDefault();
                handleZoomOut();
            } else if (e.key === '0') {
                e.preventDefault();
                handleResetZoom();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [enableKeyboardShortcuts, handleZoomIn, handleZoomOut, handleResetZoom]);

    return {
        zoom,
        pan,
        isDragging,
        setZoom,
        setPan,
        handleZoomIn,
        handleZoomOut,
        handleResetZoom,
        handleMouseDownPan,
        handleCanvasDoubleClick,
    };
}

export default useCanvasZoomPan;
