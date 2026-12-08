import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
    getAssignedImages,
    getRevisionMessages,
    saveAnnotation,
    updateOriginalContent,
} from '../../services/imageService';
import { getMyReviewSummary } from '../../services/reviewService';
import { socket } from '../../socket.js';
import './Annotator.css';
import { Loader2, MessageSquare, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import ThemeToggle from '../../components/ThemeToggle';
import LanguageToggle from '../../components/LanguageToggle';
import AnnotatorSidebar from './components/AnnotatorSidebar';
import AnnotatorTextPanel from './components/AnnotatorTextPanel';
import RevisionFeedbackModal from './components/RevisionFeedbackModal';
import { useAuth } from '../../context/AuthContext';
import { useSidebarToggle } from '../../hooks/useSidebarToggle';
import { useCanvasZoomPan } from '../../hooks/useCanvasZoomPan';
import { useSplitPaneResize } from '../../hooks/useSplitPaneResize';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import DocumentImageViewer from '../../components/workspace/DocumentImageViewer';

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
    const [reviewSummary, setReviewSummary] = useState(null);
    const [revisionMessages, setRevisionMessages] = useState([]);
    const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);

    // Editing State
    const [transcription, setTranscription] = useState('');
    const [originalText, setOriginalText] = useState('');
    const [showOriginal, setShowOriginal] = useState(false);
    const [fontSize, setFontSize] = useState(15);
    const [isSaving, setIsSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState('');

    const viewerBodyRef = useRef(null);
    const viewerImgPanelRef = useRef(null);
    const textEditorRef = useRef(null);

    // Custom Hooks
    const { isSidebarCollapsed, toggleSidebar } = useSidebarToggle({
        storageKey: 'annotator_sidebar_collapsed',
        isBlocked: isMessageModalOpen,
    });

    const {
        zoom,
        pan,
        isDragging,
        handleZoomIn,
        handleZoomOut,
        handleResetZoom,
        handleMouseDownPan,
        handleCanvasDoubleClick,
    } = useCanvasZoomPan({
        containerRef: viewerImgPanelRef,
        resetDeps: [activeKey],
        enableKeyboardShortcuts: true,
        ignoreMousedownSelector: '.viewer-zoom-toolbar, button',
    });

    const {
        panelWidth: textPanelWidth,
        isResizing,
        handleMouseDownResize,
    } = useSplitPaneResize({
        containerRef: viewerBodyRef,
        initialWidth: 500,
        minWidth: 260,
        minOtherPanelWidth: 200,
    });
    const handleLoadNextRef = useRef(null);
    const triggerLoadNext = useCallback(() => {
        handleLoadNextRef.current?.(false);
    }, []);

    // Strictly filter items for UI display; 'saved' tab is ordered newest-first by saved date
    const displayedItems = useMemo(() => {
        const filtered = items.filter((item) => isItemMatchingFilter(item, filter));
        if (filter === 'saved') {
            return filtered.sort((a, b) => {
                const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
                const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
                if (timeB !== timeA) return timeB - timeA;
                return Number(b.id) - Number(a.id);
            });
        }
        return filtered.sort((a, b) => Number(a.id) - Number(b.id));
    }, [items, filter]);

    const canLoadMore = displayedItems.length < (pagination.totalFiltered || 0);
    const { sentinelRef, autoFetchCount, resetAutoFetch } = useInfiniteScroll({
        enabled: !isSidebarCollapsed,
        canLoadMore,
        loading,
        loadingMore,
        onLoadMore: triggerLoadNext,
    });

    const activeKeyRef = useRef(activeKey);
    const transcriptionRef = useRef(transcription);
    const originalTextRef = useRef(originalText);
    useEffect(() => {
        transcriptionRef.current = transcription;
    }, [transcription]);
    useEffect(() => {
        originalTextRef.current = originalText;
    }, [originalText]);
    const filterRef = useRef(filter);
    filterRef.current = filter;
    const currentUserRef = useRef(currentUser);
    currentUserRef.current = currentUser;
    const loadImagesRef = useRef(null);
    const latestListReqRef = useRef(0);
    const searchQueryRef = useRef(searchQuery);
    searchQueryRef.current = searchQuery;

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
        // "Latest request wins": a full list reload gets a new id; any older response
        // (or append/silent response for a different search string) is discarded.
        const isListReload = !isAppend && !isSilent;
        const reqId = isListReload ? ++latestListReqRef.current : latestListReqRef.current;
        const isStale = () =>
            reqId !== latestListReqRef.current ||
            search.trim() !== (searchQueryRef.current || '').trim();

        if (!isSilent) {
            if (isAppend) {
                setLoadingMore(true);
            } else {
                resetAutoFetch();
                setLoading(true);
            }
        }

        const trimmedSearch = search.trim();
        // Prevent 431/414 URL-too-large errors if huge text (e.g. long Khmer paragraphs) is pasted
        if (trimmedSearch.length > 500 || encodeURIComponent(trimmedSearch).length > 4000) {
            if (!isSilent && !isAppend) {
                setItems([]);
                setActiveKey(null);
                setPagination({ page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
                setLoading(false);
                setLoadingMore(false);
            }
            return [];
        }

        try {
            const data = await getAssignedImages({
                page: targetPage,
                limit: 10,
                filter: targetFilter,
                search: trimmedSearch,
            });

            if (isStale()) return [];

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
                const validFetched = fetched.filter((it) => isItemMatchingFilter(it, targetFilter));
                const nextToSelect = validFetched.length > 0 ? validFetched[0] : null;

                setItems((prevItems) => {
                    const validPrev = prevItems.filter((it) => isItemMatchingFilter(it, targetFilter));
                    const currentExistingIds = new Set(validPrev.map((it) => it.id));
                    const newItems = validFetched.filter((it) => !currentExistingIds.has(it.id));
                    const updated = [...validPrev, ...newItems].sort((a, b) => Number(a.id) - Number(b.id));
                    // Update in-memory tab cache with appended items
                    if (!search.trim()) {
                        tabsCacheRef.current[targetFilter] = {
                            items: updated,
                            page: targetPage,
                            pagination: data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 },
                            activeKey: selectFirstNew && nextToSelect ? nextToSelect.id : activeKeyRef.current,
                        };
                    }
                    return updated;
                });

                if (selectFirstNew && nextToSelect) {
                    setActiveKey(nextToSelect.id);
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
            if (isStale()) return [];
            console.error('Failed to load assigned images:', err);
            const status = err.response?.status;
            const isClientError = status >= 400 && status < 500;
            // Auto-retry only on network/5xx errors (not 4xx client errors)
            if (!isClientError && retryCount < 2) {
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
            if (!isSilent && reqId === latestListReqRef.current) {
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
        resetAutoFetch();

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
            getMyReviewSummary()
                .then((data) => setReviewSummary(data))
                .catch(() => null);
        };

        const fetchRevisionMessages = () => {
            getRevisionMessages()
                .then((data) => {
                    if (data?.revisions) {
                        setRevisionMessages(data.revisions);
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
            getMyReviewSummary()
                .then((data) => setReviewSummary(data))
                .catch(() => null);
        };

        const fetchRevisionMessages = () => {
            getRevisionMessages()
                .then((data) => {
                    if (data?.revisions) {
                        setRevisionMessages(data.revisions);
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

        const handleOriginalContentUpdated = (data) => {
            if (!data?.imageId) return;
            const imgId = data.imageId;
            const updatedOriginal = data.originalContent ?? '';

            // Only update if this image exists in the user's loaded items or tab caches
            const isInItems = itemsRef.current.some((it) => it.id === imgId);
            const isInCaches = Object.values(tabsCacheRef.current).some((c) =>
                c?.items?.some((it) => it.id === imgId)
            );
            const isCurrentActive = activeKeyRef.current === imgId;

            if (!isInItems && !isInCaches && !isCurrentActive) return;

            setItems((prev) =>
                prev.map((it) => (it.id === imgId ? { ...it, originalText: updatedOriginal } : it))
            );
            Object.keys(tabsCacheRef.current).forEach((tabKey) => {
                const cached = tabsCacheRef.current[tabKey];
                if (cached?.items) {
                    cached.items = cached.items.map((it) =>
                        it.id === imgId ? { ...it, originalText: updatedOriginal } : it
                    );
                }
            });

            if (isCurrentActive) {
                const prevOriginal = originalTextRef.current;
                setOriginalText(updatedOriginal);
                // Only sync the other user's editor if they haven't customized it away from the old original
                if (!transcriptionRef.current || transcriptionRef.current === prevOriginal) {
                    setTranscription(updatedOriginal);
                }
                const user = currentUserRef.current;
                if (!data.updatedBy || !user?.id || String(data.updatedBy) !== String(user.id)) {
                    toast(
                        t('annotator.toastOriginalUpdatedByOther', {
                            id: imgId,
                            defaultValue: `Original OCR text for Image #${imgId} was updated.`,
                        })
                    );
                }
            }
        };

        socket.on('assignment_created', handleAssignmentCreated);
        socket.on('assignment_deleted', handleAssignmentDeleted);
        socket.on('assignment_updated', handleAssignmentUpdated);
        socket.on('review_assignment_created', fetchReviewSummary);
        socket.on('review_assignment_deleted', fetchReviewSummary);
        socket.on('review_decision_saved', handleReviewDecision);
        socket.on('original_content_updated', handleOriginalContentUpdated);

        return () => {
            socket.off('assignment_created', handleAssignmentCreated);
            socket.off('assignment_deleted', handleAssignmentDeleted);
            socket.off('assignment_updated', handleAssignmentUpdated);
            socket.off('review_assignment_created', fetchReviewSummary);
            socket.off('review_assignment_deleted', fetchReviewSummary);
            socket.off('review_decision_saved', handleReviewDecision);
            socket.off('original_content_updated', handleOriginalContentUpdated);
        };
    }, [t]);

    const handleJumpToRevision = (imageId) => {
        setIsMessageModalOpen(false);
        if (filter !== 'unsaved') {
            handleFilterChange('unsaved');
        }
        setSearchQuery(String(imageId));
    };

    // Search with debounce (strictly triggers only when searchQuery changes).
    // Uses refs for items/filter/loadImages so unrelated re-renders (e.g. a response
    // arriving and updating `items`) can never cancel the pending debounced search.
    const prevSearchQueryRef = useRef(searchQuery);
    const itemsRef = useRef(items);
    itemsRef.current = items;
    useEffect(() => {
        // Strictly guard: only run if the search query string itself has actually changed
        if (prevSearchQueryRef.current === searchQuery) {
            return;
        }
        const wasSearching = prevSearchQueryRef.current.trim() !== '';
        prevSearchQueryRef.current = searchQuery;

        const trimmed = searchQuery.trim();
        const currentFilter = filterRef.current;

        // If user was searching and just cleared the search input, restore clean cache instantly
        if (!trimmed && wasSearching) {
            latestListReqRef.current += 1; // invalidate any in-flight search response
            const cached = tabsCacheRef.current[currentFilter];
            if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
                const targetKey = cached.items.some((it) => it.id === cached.activeKey)
                    ? cached.activeKey
                    : cached.items[0]?.id || null;
                setItems(cached.items);
                setPage(cached.page || 1);
                setPagination(cached.pagination || { page: 1, limit: 10, totalFiltered: cached.items.length, totalPages: 1 });
                setActiveKey(targetKey);
                setLoading(false);
                return;
            } else {
                setPage(1);
                loadImagesRef.current?.({ targetPage: 1, isAppend: false, targetFilter: currentFilter, search: '' });
                return;
            }
        }

        // Fast Client-Side Quick Jump: If exact index is already in memory, select it immediately
        const match = trimmed.match(/^(?:image\s*#?|#)?\s*(\d+)$/i);
        if (match) {
            const targetId = parseInt(match[1], 10);
            const foundInItems = itemsRef.current.find((it) => it.id === targetId);
            if (foundInItems) {
                setActiveKey(targetId);
            }
        }

        const handler = setTimeout(() => {
            setPage(1);
            loadImagesRef.current?.({ targetPage: 1, isAppend: false, targetFilter: currentFilter, search: searchQuery });
        }, 300);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    // Active item calculation (preserve current item during append fetches without falling back to #1)
    const activeItem = useMemo(() => {
        if (activeKey == null) return displayedItems[0] || null;
        return displayedItems.find((it) => it.id === activeKey) || displayedItems[0] || null;
    }, [displayedItems, activeKey]);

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
            handleResetZoom();
        } else {
            setTranscription('');
            setOriginalText('');
        }
    }, [activeKey, activeItem?.id, handleResetZoom]);

    const handleOverwriteOriginal = useCallback(async (newOriginalText) => {
        if (!activeItem) return;
        try {
            const res = await updateOriginalContent({
                imageId: activeItem.id,
                content: newOriginalText,
            });
            const updatedContent = res.originalContent ?? newOriginalText;
            setOriginalText(updatedContent);
            setTranscription(updatedContent);
            setItems((prev) =>
                prev.map((it) =>
                    it.id === activeItem.id ? { ...it, originalText: updatedContent } : it
                )
            );
            Object.keys(tabsCacheRef.current).forEach((tabKey) => {
                const cached = tabsCacheRef.current[tabKey];
                if (cached?.items) {
                    cached.items = cached.items.map((it) =>
                        it.id === activeItem.id ? { ...it, originalText: updatedContent } : it
                    );
                }
            });
            toast.success(
                t('annotator.toastOverwriteOriginalSuccess', {
                    id: activeItem.id,
                    defaultValue: `Original OCR data updated for Image #${activeItem.id}.`,
                })
            );
        } catch (err) {
            console.error('Error overwriting original OCR content:', err);
            toast.error(
                err.response?.data?.message ||
                    t('annotator.toastOverwriteOriginalError', 'Failed to update original OCR data.')
            );
            throw err;
        }
    }, [activeItem, t]);

    // Save action: updates DB table 'annotations'
    const handleSave = useCallback(async () => {
        if (!activeItem || isSaving) return;
        setIsSaving(true);
        setSaveMessage(t('annotator.savingToDb', 'Saving to database…'));

        try {
            await saveAnnotation({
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
                updatedAt: new Date().toISOString(),
            };

            const isNewlyCompleted = !activeItem.corrected && activeItem.status !== 'COMPLETED';
            const isSearching = Boolean(searchQuery.trim());

            if (filter === 'unsaved') {
                // 1. In 'unsaved' tab: image is now saved, so remove it from current list immediately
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
                    if (!isSearching && newTotalFiltered > 0) {
                        // More unsaved items still exist on the server: load page 1 seamlessly
                        loadImages({ targetPage: 1, isAppend: false, targetFilter: 'unsaved', search: '' });
                    } else {
                        setActiveKey(null);
                    }
                }

                // 4. Auto-fetch next batch if user reached the end of loaded batch and more exist on server
                if (!isSearching && remainingItems.length > 0 && currentIndex >= remainingItems.length && remainingItems.length < newTotalFiltered) {
                    handleLoadNext5(true);
                }

                // 5. Update in-memory tab cache for 'unsaved' safely:
                if (tabsCacheRef.current.unsaved) {
                    if (isSearching) {
                        // When searching, DO NOT overwrite the clean cache with the filtered search results!
                        // Instead, just remove the saved item from the cached list and decrement totalFiltered.
                        if (Array.isArray(tabsCacheRef.current.unsaved.items)) {
                            tabsCacheRef.current.unsaved.items = tabsCacheRef.current.unsaved.items.filter(
                                (it) => it.id !== activeItem.id
                            );
                            if (tabsCacheRef.current.unsaved.activeKey === activeItem.id) {
                                tabsCacheRef.current.unsaved.activeKey = tabsCacheRef.current.unsaved.items[0]?.id || null;
                            }
                        }
                        if (tabsCacheRef.current.unsaved.pagination) {
                            const cachedTotal = Math.max(0, (tabsCacheRef.current.unsaved.pagination.totalFiltered || 0) - 1);
                            tabsCacheRef.current.unsaved.pagination.totalFiltered = cachedTotal;
                            tabsCacheRef.current.unsaved.pagination.totalPages =
                                Math.ceil(cachedTotal / (tabsCacheRef.current.unsaved.pagination.limit || 10)) || 1;
                        }
                    } else {
                        // Normal mode (not searching): update cache directly with remaining items
                        tabsCacheRef.current.unsaved.items = remainingItems;
                        tabsCacheRef.current.unsaved.activeKey = nextActiveKey;
                        if (tabsCacheRef.current.unsaved.pagination) {
                            tabsCacheRef.current.unsaved.pagination.totalFiltered = newTotalFiltered;
                            tabsCacheRef.current.unsaved.pagination.totalPages =
                                Math.ceil(newTotalFiltered / (tabsCacheRef.current.unsaved.pagination.limit || 10)) || 1;
                        }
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

    // Navigation buttons: zero network requests when switching previously loaded images
    const activeIndex = displayedItems.findIndex((it) => it.id === activeKey);
    const hasPrevItem = activeIndex > 0;
    const hasNextItem = (activeIndex >= 0 && activeIndex < displayedItems.length - 1) || canLoadMore;

    const goToPrevItem = useCallback(() => {
        if (hasPrevItem) {
            resetAutoFetch();
            // Instant navigation to previous image from memory cache (no refetch)
            setActiveKey(displayedItems[activeIndex - 1].id);
        }
    }, [hasPrevItem, displayedItems, activeIndex]);

    const goToNextItem = useCallback(async () => {
        if (loadingMore || loading) return;
        resetAutoFetch();
        if (activeIndex >= 0 && activeIndex < displayedItems.length - 1) {
            // Instant navigation to next already-loaded image (no refetch)
            setActiveKey(displayedItems[activeIndex + 1].id);
        } else if (canLoadMore) {
            // At the end of currently loaded batch: fetch next batch and activate the next image
            await handleLoadNext(true);
        } else {
            toast('You have reached the last assigned image.', { icon: 'ℹ️' });
        }
    }, [activeIndex, displayedItems, canLoadMore, handleLoadNext, loadingMore, loading]);

    // Keyboard shortcuts: Ctrl + S to save, Alt + Arrow for Prev / Next
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyS' || e.key.toLowerCase() === 's')) {
                e.preventDefault();
                e.stopPropagation();
                handleSave();
                return;
            }

            // Alt + ArrowLeft / Alt + ArrowRight works anywhere (even when focused in textarea)
            if (e.altKey && e.key === 'ArrowLeft') {
                e.preventDefault();
                goToPrevItem();
                return;
            }
            if (e.altKey && e.key === 'ArrowRight') {
                e.preventDefault();
                goToNextItem();
                return;
            }
        };
        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [handleSave, goToPrevItem, goToNextItem]);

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
            const data = await getAssignedImages({
                page: 1,
                limit: 1,
                search: String(failedItem.id),
            });
            const refreshed = data?.items?.[0];
            if (refreshed?.imageUrl && refreshed.imageUrl !== failedItem.imageUrl) {
                setItems((prev) =>
                    prev.map((it) => (it.id === failedItem.id ? { ...it, imageUrl: refreshed.imageUrl } : it))
                );
            }
        } catch (err) {
            console.warn('Could not auto-refresh stale presigned URL for image #', failedItem.id, err);
        }
    }, []);

    useEffect(() => {
        handleLoadNextRef.current = handleLoadNext;
    }, [handleLoadNext]);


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
                <AnnotatorSidebar
                    isCollapsed={isSidebarCollapsed}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    isOutOfRange={isOutOfRange}
                    searchedIndex={searchedIndex}
                    assignedRanges={assignedRanges}
                    filter={filter}
                    onFilterChange={handleFilterChange}
                    stats={stats}
                    pagination={pagination}
                    loading={loading}
                    loadingMore={loadingMore}
                    displayedItems={displayedItems}
                    activeKey={activeKey}
                    onSelectItem={(id) => {
                        resetAutoFetch();
                        setActiveKey(id);
                    }}
                    canLoadMore={canLoadMore}
                    sentinelRef={sentinelRef}
                    autoFetchCount={autoFetchCount}
                    onLoadMore={() => {
                        resetAutoFetch();
                        handleLoadNext(false);
                    }}
                    onImageError={handleImageError}
                    getItemStatus={getItemStatus}
                />

                {/* Main Content Workspace */}
                <main className="annotator-main">
                    {!activeItem ? (
                        <div className="annotator-placeholder">
                            {loading ? (
                                <>
                                    <Loader2 size={32} className="animate-spin" style={{ opacity: 0.7 }} />
                                    <p>{t('annotator.loadingInitial', 'Loading assigned images...')}</p>
                                </>
                            ) : (
                                <>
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
                                </>
                            )}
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
                                <DocumentImageViewer
                                    containerRef={viewerImgPanelRef}
                                    imageUrl={activeItem.imageUrl}
                                    imageAlt={`Image ${activeItem.id}`}
                                    fallbackContent={
                                        <div className="p-8 text-center text-xs opacity-60">
                                            Image path: {activeItem.path}
                                        </div>
                                    }
                                    fetchPriority="high"
                                    onImageError={(e) => {
                                        handleImageError(activeItem);
                                        e.target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="100%" height="100%" fill="%23e5e7eb"/><text x="50%" y="50%" fill="%236b7280" font-family="sans-serif" font-size="14" text-anchor="middle" dominant-baseline="middle">R2 Image Preview Loading / Refreshing…</text></svg>';
                                    }}
                                    zoom={zoom}
                                    pan={pan}
                                    isDragging={isDragging}
                                    onMouseDownPan={handleMouseDownPan}
                                    onDoubleClick={handleCanvasDoubleClick}
                                    onZoomIn={handleZoomIn}
                                    onZoomOut={handleZoomOut}
                                    onResetZoom={handleResetZoom}
                                    hintBadge={
                                        <div className="viewer-hint-badge">
                                            <span>{t('annotator.viewerZoomTip')}</span>
                                            <span className="hint-dot">•</span>
                                            <span>{t('annotator.viewerPanTip')}</span>
                                        </div>
                                    }
                                    labels={{
                                        zoomOutTitle: 'Zoom Out (- or Scroll Down)',
                                        zoomInTitle: 'Zoom In (+ or Scroll Up)',
                                        resetZoomTitle: 'Reset to 100% (0)',
                                        fitTitle: t('annotator.btnFit'),
                                        fitLabel: t('annotator.btnFit'),
                                    }}
                                    classes={{
                                        panel: 'viewer-img-panel',
                                        dragging: 'is-dragging',
                                        viewport: 'viewer-img-viewport',
                                        image: 'viewer-img',
                                        toolbar: 'viewer-zoom-toolbar',
                                        zoomBtn: 'zoom-btn',
                                        zoomLabelBtn: 'zoom-label-btn',
                                        zoomDivider: 'zoom-divider',
                                        fitBtn: 'zoom-btn fit-btn',
                                    }}
                                />

                                {/* Resizer Handle */}
                                <div
                                    className={`viewer-resizer ${isResizing ? 'active' : ''}`}
                                    onMouseDown={handleMouseDownResize}
                                />

                                {/* Right Panel: Transcription Editor */}
                                <AnnotatorTextPanel
                                    width={textPanelWidth}
                                    activeItem={activeItem}
                                    transcription={transcription}
                                    onTranscriptionChange={setTranscription}
                                    originalText={originalText}
                                    showOriginal={showOriginal}
                                    onToggleOriginal={() => setShowOriginal(!showOriginal)}
                                    onOverwriteOriginal={handleOverwriteOriginal}
                                    fontSize={fontSize}
                                    onFontSizeChange={setFontSize}
                                    editorRef={textEditorRef}
                                    hasPrevItem={hasPrevItem}
                                    hasNextItem={hasNextItem}
                                    loadingMore={loadingMore}
                                    onPrev={goToPrevItem}
                                    onNext={goToNextItem}
                                    isSaving={isSaving}
                                    saveMessage={saveMessage}
                                    onSave={handleSave}
                                />
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* Revision Feedback Dialog */}
            <RevisionFeedbackModal
                isOpen={isMessageModalOpen}
                onClose={() => setIsMessageModalOpen(false)}
                revisionMessages={revisionMessages}
                onJumpToRevision={handleJumpToRevision}
            />
        </div>
    );
};

export default Annotator;
