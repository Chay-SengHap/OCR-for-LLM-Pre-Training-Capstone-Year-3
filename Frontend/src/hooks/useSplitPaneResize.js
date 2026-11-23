import { useState, useCallback, useEffect } from 'react';

/**
 * Custom hook to handle mouse-drag resizing of a split panel container.
 *
 * @param {Object} options
 * @param {React.RefObject} options.containerRef - Ref to split container element
 * @param {number} [options.initialWidth=480] - Initial right panel width in px
 * @param {number} [options.minWidth=260] - Minimum right panel width in px
 * @param {number} [options.minOtherPanelWidth=200] - Minimum left panel width in px
 * @returns {{
 *   panelWidth: number,
 *   setPanelWidth: React.Dispatch<React.SetStateAction<number>>,
 *   isResizing: boolean,
 *   handleMouseDownResize: (e: React.MouseEvent) => void
 * }}
 */
export function useSplitPaneResize({
    containerRef,
    initialWidth = 480,
    minWidth = 260,
    minOtherPanelWidth = 200,
}) {
    const [panelWidth, setPanelWidth] = useState(initialWidth);
    const [isResizing, setIsResizing] = useState(false);

    const handleMouseDownResize = useCallback((e) => {
        e.preventDefault();
        setIsResizing(true);
    }, []);

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isResizing || !containerRef.current) return;
            const containerRect = containerRef.current.getBoundingClientRect();
            const newWidth = containerRect.right - e.clientX;
            if (newWidth > minWidth && newWidth < containerRect.width - minOtherPanelWidth) {
                setPanelWidth(newWidth);
            }
        };

        const handleMouseUp = () => {
            if (isResizing) setIsResizing(false);
        };

        if (isResizing) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizing, containerRef, minWidth, minOtherPanelWidth]);

    return {
        panelWidth,
        setPanelWidth,
        isResizing,
        handleMouseDownResize,
    };
}

export default useSplitPaneResize;
