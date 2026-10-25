import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api.js';
import './Annotator.css';
import ThemeToggle from '../../components/ThemeToggle';
import LanguageToggle from '../../components/LanguageToggle';
import { useAuth } from '../../context/AuthContext';

export const Annotator = () => {
    const navigate = useNavigate();
    const { user: currentUser, logoutUser } = useAuth();

    // Data State from Database & Cloudflare R2
    const [items, setItems] = useState([]);
    const [activeKey, setActiveKey] = useState(null); // numeric image id
    const [filter, setFilter] = useState('unsaved'); // 'unsaved' | 'saved'
    const [searchQuery, setSearchQuery] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
    const [stats, setStats] = useState({ total: 0, completed: 0, unsaved: 0 });
    const [assignedRanges, setAssignedRanges] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [autoFetchCount, setAutoFetchCount] = useState(0);

    // Editing State
    const [transcription, setTranscription] = useState('');
    const [originalText, setOriginalText] = useState('');
    const [showOriginal, setShowOriginal] = useState(false);
    const [fontSize, setFontSize] = useState(15);
    const [zoom, setZoom] = useState(100);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState('');
    const [textPanelWidth, setTextPanelWidth] = useState(500);
    const [isResizing, setIsResizing] = useState(false);

    const viewerBodyRef = useRef(null);
    const viewerImgPanelRef = useRef(null);
    const textEditorRef = useRef(null);

    const zoomRef = useRef(100);
    const panRef = useRef({ x: 0, y: 0 });
    const isDraggingRef = useRef(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
    const panStartRef = useRef({ x: 0, y: 0 });
    const sentinelRef = useRef(null);
    const lastFetchTimeRef = useRef(0);
    const autoFetchCountRef = useRef(0);

    // In-memory tab cache (lives purely in RAM during active browser session)
    // Avoids redundant network and Cloudflare R2 requests when switching between 'unsaved' and 'saved'
    const tabsCacheRef = useRef({
        unsaved: null,
        saved: null,
    });

    // Load assigned images from Backend API & Cloudflare R2
    // If isAppend is true, newly fetched images are appended to items (they do NOT replace or wipe out previous ones)
    const loadImages = useCallback(async ({
        targetPage = 1,
        isAppend = false,
        selectFirstNew = false,
        targetFilter = filter,
        search = searchQuery,
    } = {}) => {
        if (isAppend) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }

        try {
            const res = await api.get('/images/assigned', {
                params: {
                    page: targetPage,
                    limit: 10,
                    filter: targetFilter,
                    search: search.trim(),
                },
            });

            const data = res.data;
            const fetched = data.items || [];

            if (isAppend) {
                // Append without duplicates - previous images remain in memory and do not disappear
                setItems((prevItems) => {
                    const existingIds = new Set(prevItems.map((it) => it.id));
                    const uniqueNew = fetched.filter((it) => !existingIds.has(it.id));
                    const updated = [...prevItems, ...uniqueNew];
                    // Update in-memory tab cache with appended items
                    if (!search.trim()) {
                        tabsCacheRef.current[targetFilter] = {
                            items: updated,
                            page: targetPage,
                            pagination: data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 },
                            activeKey: selectFirstNew && fetched.length > 0 ? fetched[0].id : activeKey,
                        };
                    }
                    return updated;
                });

                if (selectFirstNew && fetched.length > 0) {
                    setActiveKey(fetched[0].id);
                }
            } else {
                setItems(fetched);
                let nextActiveKey = null;
                if (fetched.length > 0) {
                    setActiveKey((prevKey) => {
                        const stillExists = fetched.some((it) => it.id === prevKey);
                        nextActiveKey = stillExists ? prevKey : fetched[0].id;
                        return nextActiveKey;
                    });
                } else {
                    setActiveKey(null);
                }

                // Cache page 1 in memory for this filter
                if (!search.trim()) {
                    tabsCacheRef.current[targetFilter] = {
                        items: fetched,
                        page: targetPage,
                        pagination: data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 },
                        activeKey: nextActiveKey || (fetched[0]?.id ?? null),
                    };
                }
            }

            setPage(targetPage);
            setPagination(data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 });
            if (data.stats) setStats(data.stats);
            if (data.assignments) {
                setAssignedRanges(
                    data.assignments.map((a) =>
                        a.assigneeName && currentUser?.role === 'ADMIN'
                            ? `${a.range} (${a.assigneeName})`
                            : a.range
                    )
                );
            }
            return fetched;
        } catch (err) {
            console.error('Failed to load assigned images:', err);
            const msg = err.response?.data?.message || 'Could not load assigned images from database.';
            toast.error(msg);
            return [];
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [filter, searchQuery, currentUser?.role, activeKey]);

    // Handle filter tab click (switches tab, restoring from in-memory cache if available with 0 network calls)
    const handleFilterChange = (newFilter) => {
        if (newFilter === filter) return;

        // 1. Save current active tab state into in-memory cache before leaving
        if (!searchQuery.trim()) {
            tabsCacheRef.current[filter] = {
                items,
                page,
                pagination,
                activeKey,
            };
        }

        setFilter(newFilter);
        autoFetchCountRef.current = 0;
        setAutoFetchCount(0);

        // 2. If the destination tab is already cached in memory, restore it instantly (0 network requests, 0 R2 calls!)
        if (!searchQuery.trim() && tabsCacheRef.current[newFilter]) {
            const cached = tabsCacheRef.current[newFilter];
            setItems(cached.items || []);
            setPage(cached.page || 1);
            setPagination(cached.pagination || { page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
            setActiveKey(cached.activeKey);
            return;
        }

        // 3. Otherwise, fetch page 1 from backend for the first time
        setPage(1);
        loadImages({ targetPage: 1, isAppend: false, targetFilter: newFilter, search: searchQuery });
    };

    // Load next batch of images without disappearing existing ones
    const handleLoadNext = useCallback(async (autoSelectFirst = false) => {
        if (loadingMore || loading) return;
        const nextPage = page + 1;
        await loadImages({
            targetPage: nextPage,
            isAppend: true,
            selectFirstNew: autoSelectFirst,
            targetFilter: filter,
            search: searchQuery,
        });
    }, [loadingMore, loading, page, loadImages, filter, searchQuery]);

    const handleLoadNext5 = handleLoadNext; // Backward-compatibility alias

    // Initial load on mount
    useEffect(() => {
        loadImages({ targetPage: 1, isAppend: false, targetFilter: 'unsaved', search: '' });
    }, []);

    // Search with debounce (skips redundant duplicate fetch on initial mount)
    const isFirstSearchRef = useRef(true);
    useEffect(() => {
        if (isFirstSearchRef.current) {
            isFirstSearchRef.current = false;
            return;
        }
        const handler = setTimeout(() => {
            setPage(1);
            loadImages({ targetPage: 1, isAppend: false, targetFilter: filter, search: searchQuery });
        }, 350);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    // Active item calculation
    const activeItem = items.find((it) => it.id === activeKey) || items[0] || null;

    // Sync transcription text when active item changes
    useEffect(() => {
        if (activeItem) {
            setTranscription(activeItem.corrected_output || activeItem.originalText || '');
            setOriginalText(activeItem.originalText || '');
            setSaveMessage('');
            setZoom(100);
            setPan({ x: 0, y: 0 });
            zoomRef.current = 100;
            panRef.current = { x: 0, y: 0 };
        } else {
            setTranscription('');
            setOriginalText('');
        }
    }, [activeKey, activeItem?.id]);

    // Save action: updates DB table 'annotations'
    const handleSave = useCallback(async () => {
        if (!activeItem) return;
        setIsSaving(true);
        setSaveMessage('Saving to database…');

        try {
            await api.post('/images/save-annotation', {
                imageId: activeItem.id,
                correctedContent: transcription,
                status: 'COMPLETED',
            });

            // Update item locally
            const updatedActiveItem = {
                ...activeItem,
                corrected_output: transcription,
                corrected: true,
                status: 'COMPLETED',
            };

            setItems((prevItems) =>
                prevItems.map((item) => {
                    if (item.id === activeItem.id) {
                        return updatedActiveItem;
                    }
                    return item;
                })
            );

            // Synchronize in-memory tab cache so switching to 'saved' tab immediately includes it
            if (tabsCacheRef.current.unsaved?.items) {
                tabsCacheRef.current.unsaved.items = tabsCacheRef.current.unsaved.items.map((it) =>
                    it.id === activeItem.id ? updatedActiveItem : it
                );
            }

            if (tabsCacheRef.current.saved?.items) {
                const existingIdx = tabsCacheRef.current.saved.items.findIndex((it) => it.id === activeItem.id);
                if (existingIdx >= 0) {
                    tabsCacheRef.current.saved.items[existingIdx] = updatedActiveItem;
                } else {
                    tabsCacheRef.current.saved.items = [updatedActiveItem, ...tabsCacheRef.current.saved.items];
                }
            }

            // Update global stats
            setStats((prev) => ({
                ...prev,
                completed: prev.completed + (activeItem.corrected ? 0 : 1),
                unsaved: Math.max(0, prev.unsaved - (activeItem.corrected ? 0 : 1)),
            }));

            setSaveMessage('✓ Saved to Database');
            toast.success(`Image #${activeItem.id} saved to annotation table!`);

            // Advance to next image in current loaded list, or auto-fetch next 5 if at end
            const currentIndex = items.findIndex((it) => it.id === activeKey);
            if (currentIndex >= 0 && currentIndex < items.length - 1) {
                setActiveKey(items[currentIndex + 1].id);
            } else if (items.length < (pagination.totalFiltered || 0)) {
                handleLoadNext5(true);
            }
        } catch (err) {
            console.error('Error saving annotation:', err);
            setSaveMessage('Error saving');
            toast.error(err.response?.data?.message || 'Failed to save annotation to database.');
        } finally {
            setIsSaving(false);
        }
    }, [activeItem, activeKey, transcription, items, pagination.totalFiltered, handleLoadNext5]);

    // Keyboard shortcut: Ctrl + S to save
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                handleSave();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleSave]);

    // Split panel resizing
    const handleMouseDownResize = (e) => {
        e.preventDefault();
        setIsResizing(true);
    };

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isResizing || !viewerBodyRef.current) return;
            const containerRect = viewerBodyRef.current.getBoundingClientRect();
            const newWidth = containerRect.right - e.clientX;
            if (newWidth > 260 && newWidth < containerRect.width - 200) {
                setTextPanelWidth(newWidth);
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
    }, [isResizing]);

    // Zoom & Pan Actions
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
    // while completely preventing browser whole-page zoom or scrolling
    useEffect(() => {
        const container = viewerImgPanelRef.current;
        if (!container) return;

        const handleWheel = (e) => {
            e.preventDefault();
            e.stopPropagation();

            const rect = container.getBoundingClientRect();
            // Mouse position relative to center of image container
            const mouseX = e.clientX - (rect.left + rect.width / 2);
            const mouseY = e.clientY - (rect.top + rect.height / 2);

            const currentZoom = zoomRef.current;
            const currentPan = panRef.current;

            // Exponential zoom scaling for smooth response across physical mouse wheels & precision touchpads
            const zoomDelta = -e.deltaY;
            const clampedDelta = Math.max(-180, Math.min(180, zoomDelta));
            const factor = Math.exp(clampedDelta * 0.002);

            const newZoom = Math.max(30, Math.min(800, Math.round(currentZoom * factor)));
            if (newZoom === currentZoom) return;

            const scaleRatio = newZoom / currentZoom;

            // Anchor zoom strictly under the mouse cursor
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
    }, [activeItem?.id]);

    // Pan via Mouse Dragging
    const handleMouseDownPan = (e) => {
        // Only trigger on primary or middle button
        if (e.button !== 0 && e.button !== 1) return;
        // Ignore if clicking on buttons or toolbar
        if (e.target.closest('.viewer-zoom-toolbar') || e.target.closest('button')) return;

        e.preventDefault();
        isDraggingRef.current = true;
        setIsDragging(true);
        dragStartRef.current = { x: e.clientX, y: e.clientY };
        panStartRef.current = { ...panRef.current };
    };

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

    // Double click on viewer canvas to reset zoom and pan
    const handleCanvasDoubleClick = (e) => {
        if (e.target.closest('.viewer-zoom-toolbar') || e.target.closest('button')) return;
        handleResetZoom();
    };

    // Keyboard shortcuts for zooming (+, -, 0) when not typing in the text editor
    useEffect(() => {
        const handleKeyDown = (e) => {
            const isEditing = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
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
    }, [handleZoomIn, handleZoomOut, handleResetZoom]);

    // Navigation buttons: zero network requests when switching previously loaded images
    const activeIndex = items.findIndex((it) => it.id === activeKey);
    const hasPrevItem = activeIndex > 0;
    const canLoadMore = items.length < (pagination.totalFiltered || 0);
    const hasNextItem = (activeIndex >= 0 && activeIndex < items.length - 1) || canLoadMore;

    // Background speculative preloading of Image N + 1 into browser cache
    useEffect(() => {
        if (!activeItem || items.length === 0) return;
        const currentIndex = items.findIndex((it) => it.id === activeItem.id);
        if (currentIndex >= 0 && currentIndex < items.length - 1) {
            const nextItem = items[currentIndex + 1];
            if (nextItem?.imageUrl) {
                const prefetchImg = new Image();
                prefetchImg.src = nextItem.imageUrl;
            }
        }
    }, [activeItem?.id, items]);

    // Stale URL resilience: silently re-fetch a fresh presigned URL if an image fails to load (e.g. after 4h expiry)
    const handleImageError = useCallback(async (failedItem) => {
        if (!failedItem?.id) return;
        try {
            const res = await api.get('/images/assigned', {
                params: { page: 1, limit: 1, search: String(failedItem.id) },
            });
            const refreshed = res.data?.items?.[0];
            if (refreshed?.imageUrl && refreshed.imageUrl !== failedItem.imageUrl) {
                setItems((prev) =>
                    prev.map((it) => (it.id === failedItem.id ? { ...it, imageUrl: refreshed.imageUrl } : it))
                );
            }
        } catch (err) {
            console.warn('Could not auto-refresh stale presigned URL for image #', failedItem.id, err);
        }
    }, []);

    // Infinite scroll on sidebar using IntersectionObserver with rapid scroll throttle & cap
    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel || !canLoadMore || loadingMore || loading) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const now = Date.now();
                // 1. Throttle: enforce minimum 700ms cooldown between automated fetches
                if (now - lastFetchTimeRef.current < 700) return;

                // 2. Cap: pause after 3 consecutive auto-loads without annotator interaction
                if (autoFetchCountRef.current >= 3) return;

                if (entries[0].isIntersecting && !loadingMore && !loading && canLoadMore) {
                    lastFetchTimeRef.current = now;
                    autoFetchCountRef.current += 1;
                    setAutoFetchCount(autoFetchCountRef.current);
                    handleLoadNext(false);
                }
            },
            {
                root: null,
                rootMargin: '100px',
                threshold: 0.1,
            }
        );

        observer.observe(sentinel);
        return () => {
            observer.unobserve(sentinel);
            observer.disconnect();
        };
    }, [canLoadMore, loadingMore, loading, handleLoadNext]);

    const goToPrevItem = () => {
        if (hasPrevItem) {
            autoFetchCountRef.current = 0;
            setAutoFetchCount(0);
            // Instant navigation to previous image from memory cache (no refetch)
            setActiveKey(items[activeIndex - 1].id);
        }
    };

    const goToNextItem = async () => {
        autoFetchCountRef.current = 0;
        setAutoFetchCount(0);
        if (activeIndex >= 0 && activeIndex < items.length - 1) {
            // Instant navigation to next already-loaded image (no refetch)
            setActiveKey(items[activeIndex + 1].id);
        } else if (canLoadMore) {
            // At the end of currently loaded batch: fetch next batch and activate the next image
            await handleLoadNext(true);
        } else {
            toast('You have reached the last assigned image.', { icon: 'ℹ️' });
        }
    };

    // Logout
    const handleLogout = async () => {
        try {
            await logoutUser();
            toast.success('Signed out successfully.');
            navigate('/login', { replace: true });
        } catch {
            navigate('/login', { replace: true });
        }
    };

    return (
        <div className="annotator-root">
            {/* Topbar */}
            <header className="annotator-topbar">
                <div className="annotator-brand">
                    <svg className="annotator-brand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
                    </svg>
                    <h1 className="annotator-title">Khmer OCR &ndash; Annotation Workspace</h1>
                </div>

                <div className="annotator-topbar-right">
                    <div className="annotator-stats">
                        <div className="stat-item" title="Total images assigned to you">
                            <span>Assigned:</span>
                            <span className="stat-value">{stats.total.toLocaleString()}</span>
                        </div>
                        <span>|</span>
                        <div className="stat-item" title="Images awaiting your review">
                            <span>Unsaved:</span>
                            <span className="stat-value">{stats.unsaved.toLocaleString()}</span>
                        </div>
                        <span>|</span>
                        <div className="stat-item" title="Completed ground-truth records">
                            <span>Completed:</span>
                            <span className="stat-value highlight">{stats.completed.toLocaleString()}</span>
                        </div>
                    </div>

                    {currentUser?.role === 'ADMIN' && (
                        <button
                            type="button"
                            className="annotator-nav-link"
                            onClick={() => navigate('/admin')}
                            title="Return to Admin Overview"
                        >
                            Admin Dashboard
                        </button>
                    )}

                    <button
                        type="button"
                        className="annotator-logout-btn"
                        onClick={handleLogout}
                        title="Sign Out"
                    >
                        Sign Out
                    </button>
                </div>
            </header>

            {/* Layout */}
            <div className="annotator-layout">
                {/* Sidebar */}
                <aside className="annotator-sidebar">
                    <div className="sidebar-controls">
                        <div className="sidebar-search-box">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input
                                type="text"
                                className="sidebar-search-input"
                                placeholder="Search ID, book, or content…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        <div className="sidebar-filter-tabs">
                            <button
                                type="button"
                                className={`filter-tab ${filter === 'unsaved' ? 'active' : ''}`}
                                onClick={() => handleFilterChange('unsaved')}
                            >
                                Unsaved ({stats.unsaved})
                            </button>
                            <button
                                type="button"
                                className={`filter-tab ${filter === 'saved' ? 'active' : ''}`}
                                onClick={() => handleFilterChange('saved')}
                            >
                                Saved ({stats.completed})
                            </button>
                        </div>
                    </div>

                    <div className="sidebar-info">
                        <span>
                            {loading ? 'Loading…' : `${pagination.totalFiltered} images found`}
                        </span>
                        <span className="text-xs opacity-75">
                            Batch: 5 per page
                        </span>
                    </div>

                    <div className="sidebar-list">
                        {loading ? (
                            <div className="sidebar-empty">Fetching assigned images from R2…</div>
                        ) : items.length === 0 ? (
                            <div className="sidebar-empty">
                                {assignedRanges.length === 0
                                    ? 'No image ranges have been assigned to your account yet. Contact an administrator.'
                                    : 'No images match the current filter or search.'}
                            </div>
                        ) : (
                            items.map((item) => {
                                const isActive = item.id === activeKey;
                                return (
                                    <div
                                        key={item.id}
                                        className={`sidebar-item ${isActive ? 'active' : ''}`}
                                        onClick={() => {
                                            autoFetchCountRef.current = 0;
                                            setAutoFetchCount(0);
                                            setActiveKey(item.id);
                                        }}
                                    >
                                        <img
                                            src={item.imageUrl}
                                            alt={`Image ${item.id}`}
                                            className="sidebar-item-thumb"
                                            loading="lazy"
                                            decoding="async"
                                            fetchPriority="low"
                                            draggable={false}
                                            onContextMenu={(e) => e.preventDefault()}
                                            onError={(e) => {
                                                handleImageError(item);
                                                e.target.style.opacity = '0.3';
                                            }}
                                        />
                                        <div className="sidebar-item-meta">
                                            <div className="sidebar-item-name">
                                                Image #{item.id} {item.filename ? `· ${item.filename}` : ''}
                                            </div>
                                            <div className="sidebar-item-sub">
                                                {item.bookId ? `Book: ${item.bookId}` : ''}
                                            </div>
                                            <div className="sidebar-item-sub">
                                                {item.corrected ? '✓ Corrected' : 'Pending review'}
                                            </div>
                                        </div>
                                        {item.corrected && <span className="sidebar-item-badge">✓</span>}
                                    </div>
                                );
                            })
                        )}

                        {/* Sentinel element observed by IntersectionObserver for automatic infinite scroll */}
                        {canLoadMore && (
                            <div ref={sentinelRef} className="sidebar-scroll-sentinel">
                                {loadingMore && (
                                    <div className="sentinel-loading">
                                        <span className="load-more-spinner" />
                                        <span className="text-xs opacity-75">Loading next batch…</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Cumulative pagination: load next 10 without disappearing earlier images */}
                    <div className="sidebar-pagination">
                        <div className="sidebar-count-info">
                            <span>
                                Loaded <strong>{items.length}</strong> of <strong>{pagination.totalFiltered}</strong>
                            </span>
                            <span className="text-xs opacity-60">10 / batch</span>
                        </div>
                        {autoFetchCount >= 3 && canLoadMore && (
                            <div className="sidebar-auto-paused-notice">
                                Auto-scroll paused. Click below to continue loading.
                            </div>
                        )}
                        {canLoadMore ? (
                            <button
                                type="button"
                                className="btn-load-more"
                                disabled={loadingMore || loading}
                                onClick={() => {
                                    autoFetchCountRef.current = 0;
                                    setAutoFetchCount(0);
                                    handleLoadNext(false);
                                }}
                                title="Fetch next 10 assigned images without losing previous ones"
                            >
                                {loadingMore ? (
                                    <>
                                        <span className="load-more-spinner" />
                                        Loading next 10…
                                    </>
                                ) : (
                                    <>+ Load Next 10 Images</>
                                )}
                            </button>
                        ) : pagination.totalFiltered > 0 ? (
                            <div className="sidebar-all-loaded">
                                ✓ All assigned images loaded
                            </div>
                        ) : null}
                    </div>
                </aside>

                {/* Main Content Workspace */}
                <main className="annotator-main">
                    {!activeItem ? (
                        <div className="annotator-placeholder">
                            <svg className="annotator-placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                                <circle cx="8.5" cy="8.5" r="1.5" />
                                <polyline points="21 15 16 10 5 21" />
                            </svg>
                            <p>
                                {assignedRanges.length === 0
                                    ? 'No image ranges currently assigned to your account. Please ask the administrator to assign an index range to you.'
                                    : 'Select an image from the sidebar to start reviewing annotations.'}
                            </p>
                        </div>
                    ) : (
                        <div className="annotator-viewer">
                            {/* Viewer Header */}
                            <div className="viewer-header">
                                <div className="viewer-header-left">
                                    <span className="viewer-key">
                                        Image #{activeItem.id} &ndash; {activeItem.path}
                                    </span>
                                    {activeItem.corrected ? (
                                        <span className="badge-corrected">✓ Corrected in Database</span>
                                    ) : (
                                        <span className="text-xs text-amber-500 font-semibold">● Pending Review</span>
                                    )}
                                </div>

                                <div className="viewer-nav-actions">
                                    <button
                                        type="button"
                                        className="viewer-nav-btn"
                                        disabled={!hasPrevItem}
                                        onClick={goToPrevItem}
                                        title="Previous image (instant, no refetch)"
                                    >
                                        &larr; Prev Image
                                    </button>
                                    <button
                                        type="button"
                                        className="viewer-nav-btn"
                                        disabled={!hasNextItem || loadingMore}
                                        onClick={goToNextItem}
                                        title={
                                            activeIndex === items.length - 1 && canLoadMore
                                                ? 'Fetch & open next assigned image'
                                                : 'Next image'
                                        }
                                    >
                                        {loadingMore ? 'Loading…' : 'Next Image \u2192'}
                                    </button>
                                </div>
                            </div>

                            {/* Viewer Body with Splitter */}
                            <div className="viewer-body" ref={viewerBodyRef}>
                                {/* Left Panel: Image from Cloudflare R2 */}
                                <div
                                    className={`viewer-img-panel ${isDragging ? 'is-dragging' : ''}`}
                                    ref={viewerImgPanelRef}
                                    onMouseDown={handleMouseDownPan}
                                    onDoubleClick={handleCanvasDoubleClick}
                                    onContextMenu={(e) => e.preventDefault()}
                                >
                                    <div className="viewer-hint-badge">
                                        <span>Scroll to zoom</span>
                                        <span className="hint-dot">•</span>
                                        <span>Drag to pan</span>
                                    </div>

                                    <div
                                        className="viewer-img-viewport"
                                        style={{
                                            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`,
                                            transformOrigin: 'center center',
                                            transition: isDragging ? 'none' : 'transform 0.08s ease-out',
                                        }}
                                    >
                                        {activeItem.imageUrl ? (
                                            <img
                                                src={activeItem.imageUrl}
                                                alt={`Image ${activeItem.id}`}
                                                className="viewer-img"
                                                fetchPriority="high"
                                                draggable={false}
                                                onDragStart={(e) => e.preventDefault()}
                                                onContextMenu={(e) => e.preventDefault()}
                                                onError={(e) => {
                                                    handleImageError(activeItem);
                                                    e.target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="100%" height="100%" fill="%23e5e7eb"/><text x="50%" y="50%" fill="%236b7280" font-family="sans-serif" font-size="14" text-anchor="middle" dominant-baseline="middle">R2 Image Preview Loading / Refreshing…</text></svg>';
                                                }}
                                            />
                                        ) : (
                                            <div className="p-8 text-center text-xs opacity-60">
                                                Image path: {activeItem.path}
                                            </div>
                                        )}
                                    </div>

                                    {/* Zoom Floating Toolbar */}
                                    <div className="viewer-zoom-toolbar" onClick={(e) => e.stopPropagation()}>
                                        <button
                                            type="button"
                                            className="zoom-btn"
                                            onClick={handleZoomOut}
                                            title="Zoom Out (- or Scroll Down)"
                                        >
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                <line x1="5" y1="12" x2="19" y2="12" />
                                            </svg>
                                        </button>
                                        <button
                                            type="button"
                                            className="zoom-label-btn"
                                            onClick={handleResetZoom}
                                            title="Reset to 100% (0)"
                                        >
                                            {zoom}%
                                        </button>
                                        <button
                                            type="button"
                                            className="zoom-btn"
                                            onClick={handleZoomIn}
                                            title="Zoom In (+ or Scroll Up)"
                                        >
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                <line x1="12" y1="5" x2="12" y2="19" />
                                                <line x1="5" y1="12" x2="19" y2="12" />
                                            </svg>
                                        </button>
                                        <span className="zoom-divider" />
                                        <button
                                            type="button"
                                            className="zoom-btn fit-btn"
                                            onClick={handleResetZoom}
                                            title="Fit to Screen / Center (Double-click)"
                                        >
                                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                                <path d="M3 3v5h5" />
                                            </svg>
                                            <span>Fit</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Resizer Handle */}
                                <div
                                    className={`viewer-resizer ${isResizing ? 'active' : ''}`}
                                    onMouseDown={handleMouseDownResize}
                                />

                                {/* Right Panel: Transcription Editor */}
                                <div className="viewer-text-panel" style={{ width: `${textPanelWidth}px` }}>
                                    <div className="text-panel-header">
                                        <span className="text-panel-title">Ground-Truth Text (Khmer)</span>
                                        <div className="font-controls">
                                            <button
                                                type="button"
                                                className="btn-toggle-original"
                                                onClick={() => setShowOriginal(!showOriginal)}
                                                title="Toggle view of original uncorrected OCR text"
                                            >
                                                {showOriginal ? 'Hide Original OCR' : 'Show Original OCR'}
                                            </button>
                                            <button
                                                type="button"
                                                className="font-btn"
                                                onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                                                title="Decrease font size"
                                            >
                                                A-
                                            </button>
                                            <button
                                                type="button"
                                                className="font-btn"
                                                onClick={() => setFontSize((s) => Math.min(32, s + 1))}
                                                title="Increase font size"
                                            >
                                                A+
                                            </button>
                                        </div>
                                    </div>

                                    {/* Optional Original OCR reference box */}
                                    {showOriginal && (
                                        <div className="original-ocr-box">
                                            <div className="original-ocr-label">
                                                <span>Original Machine OCR Content</span>
                                                <button
                                                    type="button"
                                                    className="btn-copy-original"
                                                    onClick={() => {
                                                        setTranscription(originalText);
                                                        toast.success('Reset text to original OCR content.');
                                                    }}
                                                    title="Copy into editor"
                                                >
                                                    Reset to Original
                                                </button>
                                            </div>
                                            <p>{originalText || 'No original OCR text stored for this image.'}</p>
                                        </div>
                                    )}

                                    <textarea
                                        ref={textEditorRef}
                                        className="text-editor"
                                        style={{ fontSize: `${fontSize}px` }}
                                        value={transcription}
                                        onChange={(e) => setTranscription(e.target.value)}
                                        spellCheck={false}
                                        placeholder="Enter accurate Khmer ground-truth transcription here..."
                                    />

                                    <div className="text-panel-footer">
                                        <div className="save-action-group">
                                            <button
                                                type="button"
                                                className="save-btn"
                                                disabled={isSaving}
                                                onClick={handleSave}
                                                title="Save corrected ground truth into database"
                                            >
                                                {isSaving ? 'Saving…' : 'Save Annotation'}
                                            </button>
                                            {saveMessage && (
                                                <span className="save-status-msg">{saveMessage}</span>
                                            )}
                                        </div>
                                        <span className="save-shortcut-hint">Ctrl + S to save to database</span>
                                        <div className="text-panel-footer-right" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <LanguageToggle />
                                            <ThemeToggle />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
};

export default Annotator;
