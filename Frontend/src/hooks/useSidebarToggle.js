import { useState, useCallback, useEffect } from 'react';

/**
 * Custom hook to manage workspace sidebar visibility.
 * Supports localStorage persistence and Ctrl + B / Cmd + B toggle shortcut.
 *
 * @param {Object} options
 * @param {string} options.storageKey - Key in localStorage (e.g. 'annotator_sidebar_collapsed')
 * @param {boolean} [options.isBlocked=false] - When true (e.g. modal open), shortcut is ignored
 * @returns {{ isSidebarCollapsed: boolean, toggleSidebar: () => void, setIsSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>> }}
 */
export function useSidebarToggle({ storageKey, isBlocked = false }) {
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
        try {
            return localStorage.getItem(storageKey) === 'true';
        } catch {
            return false;
        }
    });

    const toggleSidebar = useCallback(() => {
        setIsSidebarCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem(storageKey, String(next));
            } catch {
                // Ignore storage write errors (e.g., privacy/quota mode)
            }
            return next;
        });
    }, [storageKey]);

    useEffect(() => {
        const handleToggleKeyDown = (e) => {
            if (isBlocked || e.repeat) return;
            // Support English 'b' as well as Khmer keyboard layout where code is 'KeyB'
            const isBKey = e.key.toLowerCase() === 'b' || (e.code === 'KeyB' && !/^[a-z]$/i.test(e.key));
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && isBKey) {
                e.preventDefault();
                toggleSidebar();
            }
        };

        window.addEventListener('keydown', handleToggleKeyDown);
        return () => window.removeEventListener('keydown', handleToggleKeyDown);
    }, [isBlocked, toggleSidebar]);

    return {
        isSidebarCollapsed,
        toggleSidebar,
        setIsSidebarCollapsed,
    };
}

export default useSidebarToggle;
