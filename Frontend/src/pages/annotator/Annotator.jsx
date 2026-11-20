import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../api.js';
import { socket } from '../../socket.js';
import './Annotator.css';
import { ChevronLeft, ChevronRight, MessageSquare, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import ThemeToggle from '../../components/ThemeToggle';
import LanguageToggle from '../../components/LanguageToggle';
import SidebarPagination from '../../components/SidebarPagination';
import { useAuth } from '../../context/AuthContext';
import StructuredEditor from '../../components/StructuredEditor';

const getItemStatus = (item) => {
    if (!item) return { label: 'PENDING', className: 'pending' };
    const rawStatus = item.status || (item.corrected ? 'COMPLETED' : 'PENDING');
    if (rawStatus === 'APPROVED') {
        return { label: 'APPROVED', className: 'approved' };
    }
    if (rawStatus === 'NEEDS_REVISION') {
        return { label: 'NEEDS REVISION', className: 'needs_revision' };
    }
    if (rawStatus === 'COMPLETED' || item.corrected) {
        return { label: 'SAVED', className: 'approved' };
    }
    return { label: 'PENDING', className: 'pending' };
};

const isItemMatchingFilter = (item, targetFilter) => {
    if (!item) return false;
    const rawStatus = item.status || (item.corrected ? 'COMPLETED' : 'PENDING');
    const isCompleted = rawStatus === 'COMPLETED' || rawStatus === 'APPROVED' || !!item.corrected;
    if (targetFilter === 'unsaved') {
        return !isCompleted;
    }
    if (targetFilter === 'saved') {
        return isCompleted;
    }
    return true; // 'all'
};

export const Annotator = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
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
    const [assignmentsData, setAssignmentsData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [autoFetchCount, setAutoFetchCount] = useState(0);
    const [reviewSummary, setReviewSummary] = useState(null);
    const [revisionMessages, setRevisionMessages] = useState([]);
    const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);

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
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
        try {
            return localStorage.getItem('annotator_sidebar_collapsed') === 'true';
        } catch {
            return false;
        }
    });

    const toggleSidebar = useCallback(() => {
        setIsSidebarCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('annotator_sidebar_collapsed', String(next));
            } catch {
                // Ignore storage access errors
            }
            return next;
        });
    }, []);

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
    const activeKeyRef = useRef(activeKey);
    const filterRef = useRef(filter);
    filterRef.current = filter;
    const currentUserRef = useRef(currentUser);
    currentUserRef.current = currentUser;
    const loadImagesRef = useRef(null);

    // Keep activeKeyRef and cached activeKey synchronized with current selection
    useEffect(() => {
        activeKeyRef.current = activeKey;
        if (!searchQuery.trim() && tabsCacheRef.current[filter]) {
            tabsCacheRef.current[filter].activeKey = activeKey;
        }
    }, [activeKey, filter, searchQuery]);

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
        isSilent = false,
        retryCount = 0,
    } = {}) => {
        if (!isSilent) {
            if (isAppend) {
                setLoadingMore(true);
            } else {
                setLoading(true);
            }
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

            if (isSilent) {
                // Silent merge: update list and stats without interrupting active annotation canvas or typing
                setItems((prevItems) => {
                    const validPrev = prevItems.filter((it) => isItemMatchingFilter(it, targetFilter));
                    const existingMap = new Map(validPrev.map((it) => [it.id, it]));
                    const validFetched = fetched.filter((it) => isItemMatchingFilter(it, targetFilter));
                    const uniqueNew = validFetched.filter((it) => !existingMap.has(it.id));
                    const updated = [
                        ...uniqueNew,
                        ...validPrev.map((it) => {
                            const fresh = validFetched.find((f) => f.id === it.id);
                            return fresh ? { ...it, ...fresh } : it;
                        }),
                    ];
                    if (!search.trim()) {
                        tabsCacheRef.current[targetFilter] = {
                            items: updated,
                            page: targetPage,
                            pagination: data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 },
                            activeKey: activeKeyRef.current,
                        };
                    }
                    return updated;
                });

                if (!activeKeyRef.current && fetched.length > 0) {
                    const validFirst = fetched.find((it) => isItemMatchingFilter(it, targetFilter));
                    if (validFirst) setActiveKey(validFirst.id);
                }
            } else if (isAppend) {
                // Append without duplicates - previous images remain in memory and do not disappear
                setItems((prevItems) => {
                    const validPrev = prevItems.filter((it) => isItemMatchingFilter(it, targetFilter));
                    const existingIds = new Set(validPrev.map((it) => it.id));
                    const validFetched = fetched.filter((it) => isItemMatchingFilter(it, targetFilter));
                    const uniqueNew = validFetched.filter((it) => !existingIds.has(it.id));
                    const updated = [...validPrev, ...uniqueNew].sort((a, b) => Number(a.id) - Number(b.id));
                    // Update in-memory tab cache with appended items
                    if (!search.trim()) {
                        tabsCacheRef.current[targetFilter] = {
                            items: updated,
                            page: targetPage,
                            pagination: data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 },
                            activeKey: selectFirstNew && validFetched.length > 0 ? validFetched[0].id : activeKeyRef.current,
                        };
                    }
                    return updated;
                });

                if (selectFirstNew && fetched.length > 0) {
                    const validFirst = fetched.find((it) => isItemMatchingFilter(it, targetFilter));
                    if (validFirst) setActiveKey(validFirst.id);
                }
            } else {
                const validFetched = fetched.filter((it) => isItemMatchingFilter(it, targetFilter));
                setItems(validFetched);
                let nextActiveKey = null;
                if (validFetched.length > 0) {
                    const indexMatch = search.trim().match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
                    const searchedId = indexMatch ? parseInt(indexMatch[1], 10) : null;
                    const matchedItem = searchedId ? validFetched.find((it) => it.id === searchedId) : null;

                    if (matchedItem) {
                        nextActiveKey = matchedItem.id;
                        setActiveKey(matchedItem.id);
                    } else {
                        setActiveKey((prevKey) => {
                            const stillExists = validFetched.some((it) => it.id === prevKey);
                            nextActiveKey = stillExists ? prevKey : validFetched[0].id;
                            return nextActiveKey;
                        });
                    }
                } else {
                    setActiveKey(null);
                }

                // Cache page 1 in memory for this filter
                if (!search.trim()) {
                    tabsCacheRef.current[targetFilter] = {
                        items: validFetched,
                        page: targetPage,
                        pagination: data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 },
                        activeKey: nextActiveKey || (validFetched[0]?.id ?? null),
                    };
                }
            }

            if (!isSilent) {
                setPage(targetPage);
            }
            setPagination(data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 });
            if (data.stats) setStats(data.stats);
            if (data.assignments) {
                setAssignmentsData(data.assignments);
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
            // Auto-retry once after 800ms if initial connection/handshake was still warming up
            if (retryCount < 2) {
                await new Promise((res) => setTimeout(res, 800));
                return loadImagesRef.current?.({
                    targetPage,
                    isAppend,
                    selectFirstNew,
                    targetFilter,
                    search,
                    isSilent,
                    retryCount: retryCount + 1,
                });
            }
            if (!isSilent) {
                const msg = err.response?.data?.message || 'Could not load assigned images from database.';
                toast.error(msg);
            }
            return [];
        } finally {
            if (!isSilent) {
                setLoading(false);
                setLoadingMore(false);
            }
        }
    }, [filter, searchQuery, currentUser?.role]);
    loadImagesRef.current = loadImages;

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
            const cleanCachedItems = (cached.items || [])
                .filter((it) => isItemMatchingFilter(it, newFilter))
                .sort((a, b) => Number(a.id) - Number(b.id));
            setItems(cleanCachedItems);
            setPage(cached.page || 1);
            setPagination(cached.pagination || { page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
            setActiveKey(cleanCachedItems.some((it) => it.id === cached.activeKey) ? cached.activeKey : cleanCachedItems[0]?.id || null);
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

    // Initial load on mount ONLY
    useEffect(() => {
        loadImagesRef.current?.({ targetPage: 1, isAppend: false, targetFilter: 'unsaved', search: '' });

        const fetchReviewSummary = () => {
            api.get('/images/reviews/summary')
                .then((res) => setReviewSummary(res.data))
                .catch(() => null);
        };

        const fetchRevisionMessages = () => {
            api.get('/images/revisions')
                .then((res) => {
                    if (res.data?.revisions) {
                        setRevisionMessages(res.data.revisions);
                    }
                })
                .catch(() => null);
        };

        fetchReviewSummary();
        fetchRevisionMessages();
    }, []); // Strictly mount only

    // Real-time socket events
    useEffect(() => {
        const fetchReviewSummary = () => {
            api.get('/images/reviews/summary')
                .then((res) => setReviewSummary(res.data))
                .catch(() => null);
        };

        const fetchRevisionMessages = () => {
            api.get('/images/revisions')
                .then((res) => {
                    if (res.data?.revisions) {
                        setRevisionMessages(res.data.revisions);
                    }
                })
                .catch(() => null);
        };

        const handleReviewDecision = (payload) => {
            fetchReviewSummary();
            fetchRevisionMessages();

            const user = currentUserRef.current;
            // Only process if this decision applies to the logged-in annotator (or ADMIN testing)
            if (payload?.targetAnnotatorId && user?.id) {
                const isTarget = String(payload.targetAnnotatorId).toLowerCase() === String(user.id).toLowerCase();
                if (!isTarget && user.role !== 'ADMIN') {
                    return;
                }
            }

            const imgId = payload?.imageId;
            const decision = payload?.decision;
            const currentTab = filterRef.current;

            if (decision === 'NEEDS_REVISION') {
                // 1. Live stats counter update: Saved (completed) -1, Unsaved +1
                setStats((prev) => ({
                    ...prev,
                    completed: Math.max(0, prev.completed - 1),
                    unsaved: prev.unsaved + 1,
                }));

                // 2. If user is currently on 'saved' tab, silently remove it from this tab
                if (currentTab === 'saved') {
                    setItems((prevItems) => {
                        const remaining = prevItems.filter((it) => it.id !== imgId);
                        if (activeKeyRef.current === imgId) {
                            setActiveKey(remaining.length > 0 ? remaining[0].id : null);
                        }
                        return remaining;
                    });
                    setPagination((prev) => {
                        const newTotal = Math.max(0, (prev.totalFiltered || 0) - 1);
                        return {
                            ...prev,
                            totalFiltered: newTotal,
                            totalPages: Math.ceil(newTotal / (prev.limit || 10)) || 1,
                        };
                    });
                } else if (currentTab === 'unsaved') {
                    // If user is currently on 'unsaved' tab, silently refresh to include this image
                    loadImagesRef.current?.({ isSilent: true, targetFilter: 'unsaved' });
                }

                // Invalidate cached tab snapshots so switching tabs fetches fresh data
                tabsCacheRef.current.saved = null;
                tabsCacheRef.current.unsaved = null;

            } else if (decision === 'APPROVED') {
                // If approved, update badge in-place in current view to APPROVED
                setItems((prevItems) =>
                    prevItems.map((it) =>
                        it.id === imgId
                            ? { ...it, status: 'APPROVED', reviewNotes: null }
                            : it
                    )
                );

                // Invalidate cached tab snapshots so switching tabs gets fresh data
                tabsCacheRef.current.saved = null;
                tabsCacheRef.current.unsaved = null;
            }
        };

        const handleAssignmentCreated = (data) => {
            const user = currentUserRef.current;
            if (data?.assigneeId && user?.id && String(data.assigneeId).toLowerCase() !== String(user.id).toLowerCase()) {
                return;
            }
            toast(t('annotator.toastNewTasks', 'New annotation tasks assigned to you!'));
            loadImagesRef.current?.({ isSilent: true, targetFilter: filterRef.current });
        };

        const handleAssignmentDeleted = (data) => {
            const user = currentUserRef.current;
            if (data?.assigneeId && user?.id && String(data.assigneeId).toLowerCase() !== String(user.id).toLowerCase()) {
                return;
            }
            loadImagesRef.current?.({ isSilent: true, targetFilter: filterRef.current });
        };

        const handleAssignmentUpdated = (data) => {
            const user = currentUserRef.current;
            if (data?.assigneeId && user?.id && String(data.assigneeId).toLowerCase() !== String(user.id).toLowerCase()) {
                return;
            }
            toast(t('annotator.toastTasksUpdated', 'Your assigned annotation tasks were updated!'));
            loadImagesRef.current?.({ isSilent: true, targetFilter: filterRef.current });
        };

        socket.on('assignment_created', handleAssignmentCreated);
        socket.on('assignment_deleted', handleAssignmentDeleted);
        socket.on('assignment_updated', handleAssignmentUpdated);
        socket.on('review_assignment_created', fetchReviewSummary);
        socket.on('review_assignment_deleted', fetchReviewSummary);
        socket.on('review_decision_saved', handleReviewDecision);

        return () => {
            socket.off('assignment_created', handleAssignmentCreated);
            socket.off('assignment_deleted', handleAssignmentDeleted);
            socket.off('assignment_updated', handleAssignmentUpdated);
            socket.off('review_assignment_created', fetchReviewSummary);
            socket.off('review_assignment_deleted', fetchReviewSummary);
            socket.off('review_decision_saved', handleReviewDecision);
        };
    }, [t]);

    const handleJumpToRevision = (imageId) => {
        setIsMessageModalOpen(false);
        if (filter !== 'unsaved') {
            handleFilterChange('unsaved');
        }
        setSearchQuery(String(imageId));
    };

    // Search with debounce (strictly triggers only when searchQuery changes)
    const prevSearchQueryRef = useRef(searchQuery);
    useEffect(() => {
        // Strictly guard: only run if the search query string itself has actually changed
        if (prevSearchQueryRef.current === searchQuery) {
            return;
        }
        const wasSearching = prevSearchQueryRef.current.trim() !== '';
        prevSearchQueryRef.current = searchQuery;

        const trimmed = searchQuery.trim();

        // If user was searching and just cleared the search input, restore clean cache instantly
        if (!trimmed && wasSearching && tabsCacheRef.current[filter]) {
            const cached = tabsCacheRef.current[filter];
            setItems(cached.items || []);
            setPage(cached.page || 1);
            setPagination(cached.pagination || { page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
            setActiveKey(cached.activeKey || cached.items?.[0]?.id || null);
            return;
        }

        // Fast Client-Side Quick Jump: If exact index is already in memory, select it immediately
        const match = trimmed.match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
        if (match) {
            const targetId = parseInt(match[1], 10);
            const foundInItems = items.find((it) => it.id === targetId);
            if (foundInItems) {
                setActiveKey(targetId);
            }
        }

        const handler = setTimeout(() => {
            setPage(1);
            loadImages({ targetPage: 1, isAppend: false, targetFilter: filter, search: searchQuery });
        }, 300);
        return () => clearTimeout(handler);
    }, [searchQuery, filter, loadImages, items]);

    // Strictly filter items for UI display to guarantee complete tab isolation and ascending order
    const displayedItems = useMemo(() => {
        return items
            .filter((item) => isItemMatchingFilter(item, filter))
            .sort((a, b) => Number(a.id) - Number(b.id));
    }, [items, filter]);

    // Active item calculation
    const activeItem = displayedItems.find((it) => it.id === activeKey) || displayedItems[0] || null;

    // Smooth-scroll active item in sidebar into view
    useEffect(() => {
        if (activeKey && !isSidebarCollapsed) {
            const el = document.getElementById(`item-${activeKey}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }
    }, [activeKey, isSidebarCollapsed]);

    // Check if searched index is outside the annotator's assigned partition
    const indexSearchMatch = searchQuery.trim().match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
    const searchedIndex = indexSearchMatch ? parseInt(indexSearchMatch[1], 10) : null;

    const isOutOfRange = useMemo(() => {
        if (searchedIndex === null || assignmentsData.length === 0) return false;
        return !assignmentsData.some((a) => searchedIndex >= a.startIndex && searchedIndex <= a.endIndex);
    }, [searchedIndex, assignmentsData]);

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
        if (!activeItem || isSaving) return;
        setIsSaving(true);
        setSaveMessage(t('annotator.savingToDb', 'Saving to database…'));

        let saveResponse = null;
        try {
            saveResponse = await api.post('/images/save-annotation', {
                imageId: activeItem.id,
                correctedContent: transcription,
                status: 'COMPLETED',
            });
        } catch (err) {
            console.error('Error saving annotation to backend:', err);
            setSaveMessage(t('annotator.errorSaving', 'Error saving'));
            toast.error(err.response?.data?.message || t('annotator.toastSaveError', { error: err.message, defaultValue: 'Failed to save annotation to database.' }));
            setIsSaving(false);
            return;
        }

        // Save succeeded on backend: confirm immediately to the user
        setSaveMessage(t('annotator.savedToDb', '✓ Saved to Database'));
        toast.success(t('annotator.toastSaveSuccess', { id: activeItem.id, defaultValue: `Image #${activeItem.id} saved to database!` }));
        setIsSaving(false);

        // Update local React UI and tab caches safely
        try {
            // Newly saved item representation
            const updatedActiveItem = {
                ...activeItem,
                corrected_output: transcription,
                corrected: true,
                status: 'COMPLETED',
            };

            const isNewlyCompleted = !activeItem.corrected && activeItem.status !== 'COMPLETED';

            if (filter === 'unsaved') {
                // 1. In 'unsaved' tab: image is now saved, so remove it from the unsaved list immediately
                const currentIndex = items.findIndex((it) => it.id === activeKey);
                const remainingItems = items.filter((item) => item.id !== activeItem.id);
                setItems(remainingItems);

                // 2. Decrement pagination totalFiltered immediately without re-fetching
                const newTotalFiltered = Math.max(0, (pagination.totalFiltered || 0) - 1);
                setPagination((prev) => ({
                    ...prev,
                    totalFiltered: newTotalFiltered,
                    totalPages: Math.ceil(newTotalFiltered / (prev.limit || 10)) || 1,
                }));

                // 3. Update active item selection:
                // Move smoothly to the next image in the remaining list
                let nextActiveKey = null;
                if (remainingItems.length > 0) {
                    if (currentIndex >= 0 && currentIndex < remainingItems.length) {
                        nextActiveKey = remainingItems[currentIndex].id;
                    } else {
                        nextActiveKey = remainingItems[remainingItems.length - 1].id;
                    }
                    setActiveKey(nextActiveKey);
                } else {
                    // No items left in the currently loaded batch
                    if (newTotalFiltered > 0) {
                        // More unsaved items still exist on the server: load page 1 seamlessly
                        loadImages({ targetPage: 1, isAppend: false, targetFilter: 'unsaved', search: searchQuery });
                    } else {
                        setActiveKey(null);
                    }
                }

                // 4. Auto-fetch next batch if user reached the end of loaded batch and more exist on server
                if (remainingItems.length > 0 && currentIndex >= remainingItems.length && remainingItems.length < newTotalFiltered) {
                    handleLoadNext5(true);
                }

                // 5. Update in-memory tab cache for 'unsaved'
                if (tabsCacheRef.current.unsaved) {
                    tabsCacheRef.current.unsaved.items = remainingItems;
                    tabsCacheRef.current.unsaved.activeKey = nextActiveKey;
                    if (tabsCacheRef.current.unsaved.pagination) {
                        tabsCacheRef.current.unsaved.pagination.totalFiltered = newTotalFiltered;
                        tabsCacheRef.current.unsaved.pagination.totalPages =
                            Math.ceil(newTotalFiltered / (tabsCacheRef.current.unsaved.pagination.limit || 10)) || 1;
                    }
                }

                // 6. Pre-populate in-memory tab cache for 'saved' so switching tabs is instant and has this item
                if (tabsCacheRef.current.saved && Array.isArray(tabsCacheRef.current.saved.items)) {
                    const existingIdx = tabsCacheRef.current.saved.items.findIndex((it) => it.id === activeItem.id);
                    if (existingIdx >= 0) {
                        tabsCacheRef.current.saved.items[existingIdx] = updatedActiveItem;
                    } else {
                        tabsCacheRef.current.saved.items = [
                            ...tabsCacheRef.current.saved.items,
                            updatedActiveItem,
                        ].sort((a, b) => Number(a.id) - Number(b.id));
                        if (tabsCacheRef.current.saved.pagination) {
                            const updatedSavedTotal = (tabsCacheRef.current.saved.pagination.totalFiltered || 0) + 1;
                            tabsCacheRef.current.saved.pagination.totalFiltered = updatedSavedTotal;
                            tabsCacheRef.current.saved.pagination.totalPages =
                                Math.ceil(updatedSavedTotal / (tabsCacheRef.current.saved.pagination.limit || 10)) || 1;
                        }
                    }
                }
            } else {
                // When in 'saved' tab:
                // Keep the item in the list and update its content in-place
                setItems((prevItems) =>
                    prevItems.map((item) => (item.id === activeItem.id ? updatedActiveItem : item))
                );

                if (tabsCacheRef.current.saved?.items) {
                    const existingIdx = tabsCacheRef.current.saved.items.findIndex((it) => it.id === activeItem.id);
                    if (existingIdx >= 0) {
                        tabsCacheRef.current.saved.items[existingIdx] = updatedActiveItem;
                    } else {
                        tabsCacheRef.current.saved.items = [
                            ...tabsCacheRef.current.saved.items,
                            updatedActiveItem,
                        ].sort((a, b) => Number(a.id) - Number(b.id));
                    }
                }

                // Advance to next image in loaded list or load next
                const currentIndex = items.findIndex((it) => it.id === activeKey);
                if (currentIndex >= 0 && currentIndex < items.length - 1) {
                    setActiveKey(items[currentIndex + 1].id);
                } else if (items.length < (pagination.totalFiltered || 0)) {
                    handleLoadNext5(true);
                }
            }

            // Update global stats
            if (isNewlyCompleted) {
                setStats((prev) => ({
                    ...prev,
                    completed: prev.completed + 1,
                    unsaved: Math.max(0, prev.unsaved - 1),
                }));
            }

            // Clear from revisionMessages if this image was undergoing revision
            setRevisionMessages((prev) => (Array.isArray(prev) ? prev.filter((m) => m?.imageId !== activeItem.id) : []));
        } catch (stateErr) {
            console.warn('Annotation saved to database, but local tab state encountered an issue:', stateErr);
            // Non-destructive fallback: refresh current view silently
            loadImages({ isSilent: true, targetFilter: filter });
        }
    }, [
        activeItem,
        activeKey,
        transcription,
        items,
        pagination.totalFiltered,
        handleLoadNext5,
        filter,
        loadImages,
        searchQuery,
        t,
        isSaving,
    ]);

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

    // Keyboard shortcut: Ctrl + B (or Cmd + B) to immediately toggle sidebar
    useEffect(() => {
        const handleToggleSidebarKeyDown = (e) => {
            if (isMessageModalOpen || e.repeat) return;
            const isBKey = e.key.toLowerCase() === 'b' || (e.code === 'KeyB' && !/^[a-z]$/i.test(e.key));
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && isBKey) {
                e.preventDefault();
                toggleSidebar();
            }
        };
        window.addEventListener('keydown', handleToggleSidebarKeyDown);
        return () => window.removeEventListener('keydown', handleToggleSidebarKeyDown);
    }, [isMessageModalOpen, toggleSidebar]);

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
            const isEditing = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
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
    const activeIndex = displayedItems.findIndex((it) => it.id === activeKey);
    const hasPrevItem = activeIndex > 0;
    const canLoadMore = displayedItems.length < (pagination.totalFiltered || 0);
    const hasNextItem = (activeIndex >= 0 && activeIndex < displayedItems.length - 1) || canLoadMore;

    // Background speculative preloading of Image N + 1 into browser cache
    useEffect(() => {
        if (!activeItem || displayedItems.length === 0) return;
        const currentIndex = displayedItems.findIndex((it) => it.id === activeItem.id);
        if (currentIndex >= 0 && currentIndex < displayedItems.length - 1) {
            const nextItem = displayedItems[currentIndex + 1];
            if (nextItem?.imageUrl) {
                const prefetchImg = new Image();
                prefetchImg.src = nextItem.imageUrl;
            }
        }
    }, [activeItem?.id, displayedItems]);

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
        if (isSidebarCollapsed || !sentinel || !canLoadMore || loadingMore || loading) return;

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
    }, [isSidebarCollapsed, canLoadMore, loadingMore, loading, handleLoadNext]);

    const goToPrevItem = () => {
        if (hasPrevItem) {
            autoFetchCountRef.current = 0;
            setAutoFetchCount(0);
            // Instant navigation to previous image from memory cache (no refetch)
            setActiveKey(displayedItems[activeIndex - 1].id);
        }
    };

    const goToNextItem = async () => {
        autoFetchCountRef.current = 0;
        setAutoFetchCount(0);
        if (activeIndex >= 0 && activeIndex < displayedItems.length - 1) {
            // Instant navigation to next already-loaded image (no refetch)
            setActiveKey(displayedItems[activeIndex + 1].id);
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
            toast.dismiss();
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
                    <button
                        type="button"
                        className="sidebar-toggle-btn"
                        onClick={toggleSidebar}
                        title={
                            isSidebarCollapsed
                                ? t('annotator.showSidebar', 'Show sidebar (Ctrl+B)')
                                : t('annotator.hideSidebar', 'Hide sidebar (Ctrl+B)')
                        }
                        aria-label={
                            isSidebarCollapsed
                                ? t('annotator.showSidebar', 'Show sidebar (Ctrl+B)')
                                : t('annotator.hideSidebar', 'Hide sidebar (Ctrl+B)')
                        }
                        aria-expanded={!isSidebarCollapsed}
                    >
                        {isSidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
                    </button>
                    <h1 className="annotator-title">{t('annotator.workspaceTitle')}</h1>
                </div>

                <div className="annotator-topbar-center">
                    <div className="annotator-stats">
                        <div className="stat-item" title={t('annotator.assignedTooltip')}>
                            <span>{t('annotator.assigned')}</span>
                            <span className="stat-value">{stats.total.toLocaleString()}</span>
                        </div>
                        <span className="stat-divider">|</span>
                        <div className="stat-item" title={t('annotator.unsavedTooltip')}>
                            <span>{t('annotator.unsaved')}</span>
                            <span className="stat-value">{stats.unsaved.toLocaleString()}</span>
                        </div>
                        <span className="stat-divider">|</span>
                        <div className="stat-item" title={t('annotator.completedTooltip')}>
                            <span>{t('annotator.completed')}</span>
                            <span className="stat-value highlight">{stats.completed.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                <div className="annotator-topbar-right">
                    <div className="annotator-topbar-actions">
                        <ThemeToggle />
                        <button
                            type="button"
                            className="annotator-msg-btn"
                            onClick={() => setIsMessageModalOpen(true)}
                            title={t('annotator.reviewMessages', 'Revision Feedback')}
                            aria-label="Review Messages"
                        >
                            <MessageSquare size={17} />
                            {revisionMessages.length > 0 && (
                                <span className="annotator-msg-badge">
                                    {revisionMessages.length > 99 ? '99+' : revisionMessages.length}
                                </span>
                            )}
                        </button>
                        <LanguageToggle />
                    </div>

                    {currentUser?.role === 'ADMIN' && (
                        <button
                            type="button"
                            className="annotator-nav-link"
                            onClick={() => navigate('/admin')}
                            title={t('annotator.adminDashboard')}
                        >
                            {t('annotator.adminDashboard')}
                        </button>
                    )}

                    {reviewSummary?.hasReviews && (
                        <button
                            type="button"
                            className="annotator-nav-link"
                            onClick={() => navigate('/reviewer')}
                            title="Peer Review Workspace"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                            <span>Peer Review</span>
                            {reviewSummary.pendingCount > 0 && (
                                <span style={{
                                    background: '#3b82f6',
                                    color: '#ffffff',
                                    borderRadius: '99px',
                                    padding: '1px 6px',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                }}>
                                    {reviewSummary.pendingCount}
                                </span>
                            )}
                        </button>
                    )}

                    <button
                        type="button"
                        className="annotator-logout-btn"
                        onClick={handleLogout}
                        title={t('annotator.signOut')}
                    >
                        {t('annotator.signOut')}
                    </button>
                </div>
            </header>

            {/* Layout */}
            <div className="annotator-layout">
                {/* Sidebar */}
                <aside
                    className={`annotator-sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}
                    aria-hidden={isSidebarCollapsed}
                >
                    <div className="sidebar-controls">
                        <div className="sidebar-search-box">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input
                                type="text"
                                className="sidebar-search-input"
                                placeholder={t('annotator.searchPlaceholder')}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    className="sidebar-search-clear"
                                    onClick={() => setSearchQuery('')}
                                    title={t('annotator.searchClear')}
                                    aria-label={t('annotator.searchClear')}
                                >
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                </button>
                            )}
                        </div>

                        {isOutOfRange && (
                            <div className="search-boundary-notice" role="alert">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="12" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                <span>
                                    {t('annotator.searchOutOfRange', {
                                        index: searchedIndex,
                                        ranges: assignedRanges.join(', '),
                                    })}
                                </span>
                            </div>
                        )}

                        <div className="sidebar-filter-tabs">
                            <button
                                type="button"
                                className={`filter-tab ${filter === 'unsaved' ? 'active' : ''}`}
                                onClick={() => handleFilterChange('unsaved')}
                            >
                                {t('annotator.tabUnsaved', { count: stats.unsaved })}
                            </button>
                            <button
                                type="button"
                                className={`filter-tab ${filter === 'saved' ? 'active' : ''}`}
                                onClick={() => handleFilterChange('saved')}
                            >
                                {t('annotator.tabSaved', { count: stats.completed })}
                            </button>
                        </div>
                    </div>

                    <div className="sidebar-info">
                        <span>
                            {loading
                                ? t('common.loading')
                                : t('annotator.imagesFound', { count: pagination.totalFiltered })}
                        </span>
                        <span className="text-xs opacity-75">
                            {t('annotator.batchSize', { size: pagination.limit || 10 })}
                        </span>
                    </div>

                    <div className="sidebar-list">
                        {loading ? (
                            <div className="sidebar-empty">{t('annotator.loadingInitial')}</div>
                        ) : displayedItems.length === 0 ? (
                            <div className="sidebar-empty">
                                {assignedRanges.length === 0
                                    ? t('annotator.emptyNoAssignments')
                                    : filter === 'unsaved' && stats.unsaved === 0
                                    ? t('annotator.allSavedPraise')
                                    : t('annotator.emptyFilterList', { filter: filter === 'unsaved' ? t('annotator.statusPending') : t('annotator.statusCorrected') })}
                            </div>
                        ) : (
                            displayedItems.map((item) => {
                                const isActive = item.id === activeKey;
                                return (
                                    <div
                                        id={`item-${item.id}`}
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
                                            <div className="sidebar-item-top">
                                                <span className="sidebar-item-name">
                                                    {t('annotator.cardImageIndex', { id: item.id })}
                                                </span>
                                                <span className={`annotator-status-pill ${getItemStatus(item).className}`}>
                                                    {getItemStatus(item).label}
                                                </span>
                                            </div>
                                            <div className="sidebar-item-snippet">
                                                {item.corrected_output || item.originalText || (
                                                    <span className="opacity-40 italic">{t('annotator.noOriginalOcr') || 'No text'}</span>
                                                )}
                                            </div>
                                        </div>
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
                                        <span className="text-xs opacity-75">{t('annotator.loadingMore')}</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Cumulative pagination: load next 10 without disappearing earlier images */}
                    <SidebarPagination
                        loadedCount={displayedItems.length}
                        totalCount={pagination.totalFiltered || 0}
                        batchSize={10}
                        loadingMore={loadingMore || loading}
                        canLoadMore={canLoadMore}
                        autoPaused={autoFetchCount >= 3}
                        onLoadMore={() => {
                            autoFetchCountRef.current = 0;
                            setAutoFetchCount(0);
                            handleLoadNext(false);
                        }}
                    />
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
                                    ? t('annotator.emptyNoAssignments')
                                    : filter === 'unsaved' && stats.unsaved === 0
                                    ? t('annotator.allSavedPraise')
                                    : t('annotator.selectImagePrompt')}
                            </p>
                        </div>
                    ) : (
                        <div className="annotator-viewer">
                            {/* Viewer Header */}
                            <div className="viewer-header">
                                <div className="viewer-header-left">
                                    <span className="viewer-key">
                                        {t('annotator.activeHeader', { id: activeItem.id })} &ndash; {activeItem.path}
                                    </span>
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
                                        <span>{t('annotator.viewerZoomTip')}</span>
                                        <span className="hint-dot">•</span>
                                        <span>{t('annotator.viewerPanTip')}</span>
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
                                            title={t('annotator.btnFit')}
                                        >
                                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                                <path d="M3 3v5h5" />
                                            </svg>
                                            <span>{t('annotator.btnFit')}</span>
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
                                        <span className="text-panel-title">{t('annotator.editorTitle')}</span>
                                        <div className="font-controls">
                                            <button
                                                type="button"
                                                className="btn-toggle-original"
                                                onClick={() => setShowOriginal(!showOriginal)}
                                                title={showOriginal ? t('annotator.hideOriginal') : t('annotator.showOriginal')}
                                            >
                                                {showOriginal ? t('annotator.hideOriginal') : t('annotator.showOriginal')}
                                            </button>
                                            <button
                                                type="button"
                                                className="font-btn"
                                                onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                                                title={t('annotator.decreaseFont')}
                                            >
                                                A-
                                            </button>
                                            <button
                                                type="button"
                                                className="font-btn"
                                                onClick={() => setFontSize((s) => Math.min(32, s + 1))}
                                                title={t('annotator.increaseFont')}
                                            >
                                                A+
                                            </button>
                                        </div>
                                    </div>

                                    {/* In-Editor Revision Feedback Strip */}
                                    {activeItem?.status === 'NEEDS_REVISION' && activeItem?.reviewNotes && (
                                        <div className="annotator-revision-strip" role="status">
                                            <div className="annotator-revision-strip-meta">
                                                <span className="annotator-revision-pill">{t('annotator.revisionNotice', 'Needs revision')}</span>
                                                {activeItem.reviewerName && (
                                                    <span className="annotator-revision-author">by {activeItem.reviewerName}</span>
                                                )}
                                            </div>
                                            <p className="annotator-revision-strip-content">{activeItem.reviewNotes}</p>
                                        </div>
                                    )}

                                    {/* Optional Original OCR reference box */}
                                    {showOriginal && (
                                        <div className="original-ocr-box">
                                            <div className="original-ocr-label">
                                                <span>{t('annotator.originalOcrContent')}</span>
                                                <button
                                                    type="button"
                                                    className="btn-copy-original"
                                                    onClick={() => {
                                                        setTranscription(originalText);
                                                        toast.success(t('annotator.toastResetOcr'));
                                                    }}
                                                    title={t('annotator.resetToOriginal')}
                                                >
                                                    {t('annotator.resetToOriginal')}
                                                </button>
                                            </div>
                                            <p>{originalText || t('annotator.noOriginalOcr')}</p>
                                        </div>
                                    )}

                                    <StructuredEditor
                                        value={transcription}
                                        onChange={setTranscription}
                                        fontSize={fontSize}
                                        placeholder={t('annotator.editorPlaceholder')}
                                        editorRef={textEditorRef}
                                    />

                                    <div className="text-panel-footer">
                                        <div className="annotator-nav-group">
                                            <button
                                                type="button"
                                                className="annotator-btn-nav"
                                                disabled={!hasPrevItem}
                                                onClick={goToPrevItem}
                                                title={`${t('annotator.btnPrev')} (←)`}
                                            >
                                                <ChevronLeft size={14} />
                                                <span>{t('annotator.btnPrev')}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="annotator-btn-nav"
                                                disabled={!hasNextItem || loadingMore}
                                                onClick={goToNextItem}
                                                title={`${t('annotator.btnNext')} (→)`}
                                            >
                                                <span>{loadingMore ? t('common.loading') : t('annotator.btnNext')}</span>
                                                <ChevronRight size={14} />
                                            </button>
                                        </div>

                                        <div className="save-action-group">
                                            {saveMessage && (
                                                <span className="save-status-msg">{saveMessage}</span>
                                            )}
                                            <button
                                                type="button"
                                                className="save-btn"
                                                disabled={isSaving}
                                                onClick={handleSave}
                                                title={`${t('annotator.btnSave')} (Ctrl+S)`}
                                            >
                                                {isSaving ? t('annotator.btnSaving') : t('annotator.btnSave')}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* Revision Feedback Dialog */}
            {isMessageModalOpen && (
                <div className="annotator-rev-overlay" onClick={() => setIsMessageModalOpen(false)}>
                    <div className="annotator-rev-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
                        <div className="annotator-rev-dialog-head">
                            <div className="annotator-rev-dialog-title">
                                <h3>{t('annotator.reviewMessages', 'Revision requests')}</h3>
                                {revisionMessages.length > 0 && (
                                    <span className="annotator-rev-count">{revisionMessages.length}</span>
                                )}
                            </div>
                            <button
                                type="button"
                                className="annotator-rev-close"
                                onClick={() => setIsMessageModalOpen(false)}
                                aria-label="Close"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="annotator-rev-dialog-body">
                            {revisionMessages.length === 0 ? (
                                <div className="annotator-rev-empty-state">
                                    <p>{t('annotator.noRevisions', 'No revisions requested. All annotations are up to date.')}</p>
                                </div>
                            ) : (
                                <div className="annotator-rev-items">
                                    {revisionMessages.map((msg) => (
                                        <div key={msg.id || msg.imageId} className="annotator-rev-row">
                                            <div className="annotator-rev-row-header">
                                                <div className="annotator-rev-row-title">
                                                    <span className="annotator-rev-index">Image #{msg.imageId}</span>
                                                    {msg.reviewerName && (
                                                        <span className="annotator-rev-by">by {msg.reviewerName}</span>
                                                    )}
                                                </div>
                                                {msg.reviewedAt && (
                                                    <time className="annotator-rev-date">
                                                        {new Date(msg.reviewedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </time>
                                                )}
                                            </div>

                                            {msg.reviewNotes && (
                                                <p className="annotator-rev-note">{msg.reviewNotes}</p>
                                            )}

                                            <div className="annotator-rev-row-action">
                                                <button
                                                    type="button"
                                                    className="annotator-rev-open-btn"
                                                    onClick={() => handleJumpToRevision(msg.imageId)}
                                                >
                                                    {t('annotator.fixImage', { id: msg.imageId, defaultValue: 'Open image' })}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Annotator;
