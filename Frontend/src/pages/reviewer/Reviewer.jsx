import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  FileCheck,
  ArrowLeft,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  getAssignedReviewImages,
  saveReviewDecision,
} from '../../services/reviewService.js';
import { updateOriginalContent } from '../../services/imageService.js';
import { getAnnotatorsForReview } from '../../services/adminService.js';
import { socket } from '../../socket.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import LanguageToggle from '../../components/LanguageToggle.jsx';
import ReviewerSidebar from './components/ReviewerSidebar.jsx';
import ReviewerVerifyPanel from './components/ReviewerVerifyPanel.jsx';
import AdminAnnotatorHub from './components/AdminAnnotatorHub.jsx';
import AnnotatorPickerModal from './components/AnnotatorPickerModal.jsx';
import RequestRevisionModal from './components/RequestRevisionModal.jsx';
import { useSidebarToggle } from '../../hooks/useSidebarToggle.js';
import { useCanvasZoomPan } from '../../hooks/useCanvasZoomPan.js';
import { useSplitPaneResize } from '../../hooks/useSplitPaneResize.js';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll.js';
import DocumentImageViewer from '../../components/workspace/DocumentImageViewer.jsx';
import './Reviewer.css';

// Map database annotation status to friendly UI badges (COMPLETED -> SAVED)
const getStatusBadge = (status, t) => {
  switch (status) {
    case 'COMPLETED':
      return { label: t ? t('reviewer.statusSaved', 'SAVED') : 'SAVED', className: 'saved' };
    case 'APPROVED':
      return { label: t ? t('reviewer.statusApproved', 'APPROVED') : 'APPROVED', className: 'approved' };
    case 'NEEDS_REVISION':
      return { label: t ? t('reviewer.statusNeedsRevision', 'NEEDS REVISION') : 'NEEDS REVISION', className: 'needs_revision' };
    default:
      return { label: t ? t('reviewer.statusPending', 'PENDING') : 'PENDING', className: 'pending' };
  }
};

export default function Reviewer() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const { user: currentUser, logoutUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  // Admin-specific review states derived from URL search params
  const selectedAnnotatorId = searchParams.get('annotatorId') || '';
  const selectedAnnotatorIdRef = useRef(selectedAnnotatorId);
  useEffect(() => {
    selectedAnnotatorIdRef.current = selectedAnnotatorId;
  }, [selectedAnnotatorId]);
  const [activeAnnotatorInfo, setActiveAnnotatorInfo] = useState(null);
  const [availableAnnotators, setAvailableAnnotators] = useState([]);
  const [isLoadingAnnotators, setIsLoadingAnnotators] = useState(isAdmin);
  const [isAnnotatorPickerOpen, setIsAnnotatorPickerOpen] = useState(false);
  const [annotatorSearch, setAnnotatorSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED' | 'REVISION'

  const handleLogout = async () => {
    try {
      toast.dismiss();
      if (logoutUser) await logoutUser();
      toast.success(t('reviewer.toastSignOut', 'Signed out successfully.'));
      navigate('/login', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    }
  };

  // Data states
  const [items, setItems] = useState([]);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const [activeItem, setActiveItem] = useState(null);
  const activeItemRef = useRef(activeItem);
  useEffect(() => {
    activeItemRef.current = activeItem;
  }, [activeItem]);

  const [filter, setFilter] = useState('to_review'); // 'to_review' | 'reviewed'
  const filterRef = useRef(filter);
  useEffect(() => {
    filterRef.current = filter;
  }, [filter]);

  const [searchQuery, setSearchQuery] = useState('');
  const searchQueryRef = useRef(searchQuery);
  const latestListReqRef = useRef(0);
  useEffect(() => {
    searchQueryRef.current = searchQuery;
  }, [searchQuery]);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, toReview: 0, reviewed: 0, awaitingAnnotator: 0, pending: 0, approved: 0 });
  const [assignments, setAssignments] = useState([]);
  const assignmentsRef = useRef(assignments);
  useEffect(() => {
    assignmentsRef.current = assignments;
  }, [assignments]);

  // In-memory tab caching to eliminate redundant backend/R2 requests when switching tabs
  const tabsCacheRef = useRef({
    to_review: null,
    reviewed: null,
  });

  // Editing & decision states
  const [editedText, setEditedText] = useState('');
  const editedTextRef = useRef(editedText);
  useEffect(() => {
    editedTextRef.current = editedText;
  }, [editedText]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [fontSize, setFontSize] = useState(15);

  const canvasRef = useRef(null);
  const splitContainerRef = useRef(null);

  // Custom Hooks
  const { isSidebarCollapsed, toggleSidebar } = useSidebarToggle({
    storageKey: 'reviewer_sidebar_collapsed',
    isBlocked: isRevisionModalOpen || isAnnotatorPickerOpen,
  });

  const handleLoadNextRef = useRef(null);
  const triggerLoadNext = useCallback(() => {
    handleLoadNextRef.current?.();
  }, []);

  const canLoadMore = items.length < (pagination.totalFiltered || 0);
  const { sentinelRef, autoFetchCount, resetAutoFetch } = useInfiniteScroll({
    enabled: !isSidebarCollapsed,
    canLoadMore,
    loading,
    loadingMore,
    onLoadMore: triggerLoadNext,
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
    containerRef: canvasRef,
    resetDeps: [activeItem?.id],
    enableKeyboardShortcuts: false,
    ignoreMousedownSelector: 'button, .reviewer-zoom-toolbar',
  });

  const {
    panelWidth: textPanelWidth,
    isResizing,
    handleMouseDownResize,
  } = useSplitPaneResize({
    containerRef: splitContainerRef,
    initialWidth: 480,
    minWidth: 280,
    minOtherPanelWidth: 250,
  });

  // Stable ref for loadReviewImages to break cyclic dependency loops in effects
  const loadReviewImagesRef = useRef(null);

  // Fetch images assigned for review with cumulative pagination support
  const loadReviewImages = useCallback(async ({
    targetPage = 1,
    isAppend = false,
    selectFirstNew = false,
    selectId = null,
    targetFilter = filterRef.current,
    isSilent = false,
    targetAnnotatorId = selectedAnnotatorIdRef.current,
    search = searchQueryRef.current,
  } = {}) => {
    await Promise.resolve();
    if (isAdmin && !targetAnnotatorId) {
      setLoading(false);
      setLoadingMore(false);
      return;
    }

      if (!isSilent) {
        if (isAppend) {
          setLoadingMore(true);
        } else {
          resetAutoFetch();
          setLoading(true);
        }
      }
      const trimmedSearch = (search || '').trim();
      // Prevent 431/414 URL-too-large errors if huge text (e.g. long Khmer paragraphs) is pasted
      if (trimmedSearch.length > 500 || encodeURIComponent(trimmedSearch).length > 4000) {
        if (!isSilent && !isAppend) {
          setItems([]);
          setActiveItem(null);
          setPagination({ page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
          setLoading(false);
          setLoadingMore(false);
        }
        return;
      }
      // "Latest request wins": discard responses from older list reloads or other search strings
      const isListReload = !isAppend && !isSilent;
      const reqId = isListReload ? ++latestListReqRef.current : latestListReqRef.current;
      const isStale = () =>
        reqId !== latestListReqRef.current ||
        trimmedSearch !== (searchQueryRef.current || '').trim();
      try {
        const data = await getAssignedReviewImages({
          page: targetPage,
        limit: 10,
        filter: targetFilter,
        search: trimmedSearch,
        ...(isAdmin && targetAnnotatorId ? { annotatorId: targetAnnotatorId } : {}),
      });

      if (isStale()) return;

      if (data.requiresSelection) {
        setItems([]);
        setActiveItem(null);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      if (data.annotator) {
        setActiveAnnotatorInfo(data.annotator);
      }

      const fetched = data.items || [];
      const newStats = data.stats || { total: 0, toReview: 0, reviewed: 0, awaitingAnnotator: 0, pending: 0, approved: 0 };
      const newPagination = data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 };

      if (isSilent) {
        // Silent update: update stats, pagination, assignments, and merge list without touching active item or canvas
        setItems((prev) => {
          const existingIds = new Set(prev.map((it) => it.id));
          const uniqueNew = fetched.filter((it) => !existingIds.has(it.id));
          const updated = [
            ...uniqueNew,
            ...prev.map((it) => {
              const fresh = fetched.find((f) => f.id === it.id);
              return fresh ? { ...it, ...fresh } : it;
            }),
          ];
          if (!trimmedSearch) {
            tabsCacheRef.current[targetFilter] = {
              items: updated,
              page: targetPage,
              pagination: newPagination,
              activeItem: activeItemRef.current,
              stats: newStats,
            };
          }
          return updated;
        });

        // Only set activeItem if there wasn't one selected yet
        if (!activeItemRef.current && fetched.length > 0) {
          setActiveItem(fetched[0]);
        }
      } else if (isAppend) {
        const nextToSelect = fetched.length > 0 ? fetched[0] : null;

        setItems((prev) => {
          const currentExistingIds = new Set(prev.map((it) => it.id));
          const newItems = fetched.filter((it) => !currentExistingIds.has(it.id));
          const updated = [...prev, ...newItems];
          if (!trimmedSearch) {
            tabsCacheRef.current[targetFilter] = {
              items: updated,
              page: targetPage,
              pagination: newPagination,
              activeItem: selectFirstNew && nextToSelect ? nextToSelect : activeItemRef.current,
              stats: newStats,
            };
          }
          return updated;
        });

        if (selectFirstNew && nextToSelect) {
          setActiveItem(nextToSelect);
        }
      } else {
        setItems(fetched);
        let nextActive = null;
        if (fetched.length > 0) {
          if (selectId) {
            nextActive = fetched.find((it) => it.id === selectId) || fetched[0];
          } else if (activeItemRef.current && fetched.some((it) => it.id === activeItemRef.current.id)) {
            nextActive = activeItemRef.current;
          } else {
            nextActive = fetched[0];
          }
        } else {
          nextActive = null;
        }
        setActiveItem(nextActive);

        if (!trimmedSearch) {
          tabsCacheRef.current[targetFilter] = {
            items: fetched,
            page: targetPage,
            pagination: newPagination,
            activeItem: nextActive,
            stats: newStats,
          };
        }
      }

      if (!isSilent) {
        setPage(targetPage);
      }
      setPagination(newPagination);
      setStats(newStats);
      setAssignments(data.assignments || []);
    } catch (err) {
      if (isStale()) return;
      console.error('Failed to load review images:', err);
      if (!isSilent) {
        toast.error(t('reviewer.toastLoadError', 'Could not load images assigned for review.'));
      }
    } finally {
      if (!isSilent && reqId === latestListReqRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [isAdmin, t]);

  useEffect(() => {
    loadReviewImagesRef.current = loadReviewImages;
  }, [loadReviewImages]);

  // Load next batch of review images without replacing existing ones
  const handleLoadNext = useCallback(async (autoSelectFirst = false) => {
    if (loadingMore || loading) return;
    const nextPage = page + 1;
    await loadReviewImages({
      targetPage: nextPage,
      isAppend: true,
      selectFirstNew: autoSelectFirst,
      targetFilter: filterRef.current,
      targetAnnotatorId: selectedAnnotatorId,
    });
  }, [loadingMore, loading, page, loadReviewImages, selectedAnnotatorId]);

  // Instant in-memory tab switching (0 network calls when cached)
  const handleFilterChange = (newFilter) => {
    if (newFilter === filter) return;

    resetAutoFetch();

    // 1. Snapshot current tab into memory
    if (!searchQuery.trim()) {
      tabsCacheRef.current[filter] = {
        items,
        page,
        pagination,
        activeItem,
        stats,
      };
    }

    setFilter(newFilter);

    // 2. If destination tab is in cache, restore instantly (0ms)
    if (!searchQuery.trim() && tabsCacheRef.current[newFilter]) {
      const cached = tabsCacheRef.current[newFilter];
      setItems(cached.items || []);
      setPage(cached.page || 1);
      setPagination(cached.pagination || { page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
      setActiveItem(cached.activeItem || (cached.items?.[0] ?? null));
      return;
    }

    // 3. Otherwise fetch page 1 from backend
    setPage(1);
    loadReviewImages({ targetPage: 1, isAppend: false, targetFilter: newFilter, targetAnnotatorId: selectedAnnotatorId });
  };

  // Main loader when annotator selection or role changes (NOT when tab filter changes)
  useEffect(() => {
    let cancelled = false;
    if (isAdmin) {
      getAnnotatorsForReview()
        .then((data) => {
          if (!cancelled) setAvailableAnnotators(data.annotators || []);
        })
        .catch((err) => {
          console.error('Failed to load annotators for review:', err);
        })
        .finally(() => {
          if (!cancelled) setIsLoadingAnnotators(false);
        });

      if (!selectedAnnotatorId) {
        return;
      }
    }
    tabsCacheRef.current = { to_review: null, reviewed: null };
    loadReviewImagesRef.current?.({ targetPage: 1, isAppend: false, targetAnnotatorId: selectedAnnotatorId, targetFilter: filterRef.current });
    return () => {
      cancelled = true;
    };
  }, [selectedAnnotatorId, isAdmin]);

  // Search input filter (only triggers when searchQuery actually changes)
  const prevSearchQueryRef = useRef(searchQuery);
  useEffect(() => {
    if (prevSearchQueryRef.current === searchQuery) return;
    prevSearchQueryRef.current = searchQuery;

    if (isAdmin && !selectedAnnotatorId) return;
    if (!searchQuery.trim()) {
      latestListReqRef.current += 1; // invalidate any in-flight search response
      const cached = tabsCacheRef.current[filterRef.current];
      if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
        resetAutoFetch();
        setItems(cached.items);
        setPage(cached.page || 1);
        setPagination(cached.pagination || { page: 1, limit: 10, totalFiltered: cached.items.length, totalPages: 1 });
        const validActive = cached.items.some((it) => it.id === cached.activeItem?.id)
          ? cached.activeItem
          : cached.items[0] ?? null;
        setActiveItem(validActive);
        setLoading(false);
        return;
      } else {
        loadReviewImagesRef.current?.({ targetPage: 1, isAppend: false, targetAnnotatorId: selectedAnnotatorId, targetFilter: filterRef.current, search: '' });
        return;
      }
    }
    // Debounce so typing a long image path / book ID sends one request, not one per key
    const handler = setTimeout(() => {
      loadReviewImagesRef.current?.({ targetPage: 1, isAppend: false, targetAnnotatorId: selectedAnnotatorId, targetFilter: filterRef.current, search: searchQuery });
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery, isAdmin, selectedAnnotatorId]);

  const handleSelectAnnotator = (annId) => {
    if (!annId) {
      setItems([]);
      setActiveItem(null);
      setActiveAnnotatorInfo(null);
      setStats({ total: 0, toReview: 0, reviewed: 0, awaitingAnnotator: 0, pending: 0, approved: 0 });
      setPagination({ page: 1, limit: 10, totalFiltered: 0, totalPages: 1 });
      setLoading(false);
      setSearchParams({});
    } else {
      setSearchParams({ annotatorId: String(annId) });
    }
    setIsAnnotatorPickerOpen(false);
  };

  // Filtered annotators for Hub search and status filter chips
  const filteredAnnotators = useMemo(() => {
    let list = availableAnnotators;
    if (hubFilter === 'PENDING') {
      list = list.filter((a) => (Number(a.toReviewCount) || 0) > 0);
    } else if (hubFilter === 'APPROVED') {
      list = list.filter((a) => (Number(a.approvedCount) || 0) > 0);
    } else if (hubFilter === 'REVISION') {
      list = list.filter((a) => (Number(a.needsRevisionCount) || 0) > 0);
    }

    if (!annotatorSearch.trim()) return list;
    const q = annotatorSearch.toLowerCase();
    return list.filter(
      (a) =>
        (a.name && a.name.toLowerCase().includes(q)) ||
        (a.username && a.username.toLowerCase().includes(q)) ||
        (a.assignedRange && a.assignedRange.toLowerCase().includes(q))
    );
  }, [availableAnnotators, annotatorSearch, hubFilter]);

  // Sync edited text and zoom when active item changes
  useEffect(() => {
    if (activeItem) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEditedText(activeItem.correctedContent || activeItem.originalContent || '');
      handleResetZoom();
    } else {
      setEditedText('');
    }
  }, [activeItem?.id, handleResetZoom]);

  const handleOverwriteOriginal = useCallback(async (newOriginalText) => {
    if (!activeItem) return;
    try {
      const res = await updateOriginalContent({
        imageId: activeItem.id,
        content: newOriginalText,
      });
      const updatedContent = res.originalContent ?? newOriginalText;
      setEditedText(updatedContent);
      setActiveItem((prev) =>
        prev && prev.id === activeItem.id
          ? { ...prev, originalContent: updatedContent }
          : prev
      );
      setItems((prev) =>
        prev.map((it) =>
          it.id === activeItem.id ? { ...it, originalContent: updatedContent } : it
        )
      );
      Object.keys(tabsCacheRef.current).forEach((tabKey) => {
        const cached = tabsCacheRef.current[tabKey];
        if (cached?.items) {
          cached.items = cached.items.map((it) =>
            it.id === activeItem.id ? { ...it, originalContent: updatedContent } : it
          );
        }
      });
      toast.success(
        t('reviewer.toastOverwriteOriginalSuccess', {
          id: activeItem.id,
          defaultValue: `Original OCR data updated for Image #${activeItem.id}.`,
        })
      );
    } catch (err) {
      console.error('Error overwriting original OCR content:', err);
      toast.error(
        err.response?.data?.message ||
          t('reviewer.toastOverwriteOriginalError', 'Failed to update original OCR data.')
      );
      throw err;
    }
  }, [activeItem, t]);

  // Real-time socket listeners for review updates
  useEffect(() => {
    const handleDecisionSaved = (data) => {
      setItems((prev) =>
        prev.map((it) =>
          it.id === data.imageId
            ? { ...it, status: data.decision, reviewNotes: data.notes || it.reviewNotes }
            : it
        )
      );
    };

    const handleAssignmentCreated = (data) => {
      // If specified, only notify if assigned to this reviewer
      if (data?.reviewerId && currentUser?.id && String(data.reviewerId) !== String(currentUser.id)) {
        return;
      }
      toast(t('reviewer.toastNewTasks', 'New review tasks assigned to you!'));
      loadReviewImagesRef.current?.({ isSilent: true });
    };

    const handleAssignmentDeleted = () => {
      loadReviewImagesRef.current?.({ isSilent: true });
    };

    // Silent WebSocket sync when an annotator saves an image:
    // Updates counters and list without showing annoying toasts
    const handleAnnotationSaved = (data) => {
      const inRange = assignmentsRef.current.some(
        (a) => data?.imageId >= a.startIndex && data?.imageId <= a.endIndex
      );
      if (inRange || currentUser?.role === 'ADMIN') {
        loadReviewImagesRef.current?.({ isSilent: true, targetFilter: filterRef.current });
      }
    };

    const handleOriginalContentUpdated = (data) => {
      if (!data?.imageId) return;
      const imgId = data.imageId;
      const updatedOriginal = data.originalContent ?? '';

      const isCurrentActive = activeItemRef.current?.id === imgId;
      const isInItems = itemsRef.current.some((it) => it.id === imgId);
      const isInCaches = Object.values(tabsCacheRef.current).some((c) =>
        c?.items?.some((it) => it.id === imgId)
      );

      if (!isInItems && !isInCaches && !isCurrentActive) return;

      if (isInItems) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === imgId ? { ...it, originalContent: updatedOriginal } : it
          )
        );
      }

      Object.keys(tabsCacheRef.current).forEach((tabKey) => {
        const cached = tabsCacheRef.current[tabKey];
        if (cached?.items) {
          cached.items = cached.items.map((it) =>
            it.id === imgId ? { ...it, originalContent: updatedOriginal } : it
          );
        }
      });

      if (isCurrentActive) {
        const prevOriginal = activeItemRef.current?.originalContent || '';
        setActiveItem((prev) =>
          prev && prev.id === imgId ? { ...prev, originalContent: updatedOriginal } : prev
        );
        // Only sync the other user's editor if they haven't customized it away from the old original
        if (!editedTextRef.current || editedTextRef.current === prevOriginal) {
          setEditedText(updatedOriginal);
        }
        if (!data.updatedBy || !currentUser?.id || String(data.updatedBy) !== String(currentUser.id)) {
          toast(
            t('reviewer.toastOriginalUpdatedByOther', {
              id: imgId,
              defaultValue: `Original OCR text for Image #${imgId} was updated.`,
            })
          );
        }
      }
    };

    socket.on('review_decision_saved', handleDecisionSaved);
    socket.on('review_assignment_created', handleAssignmentCreated);
    socket.on('review_assignment_deleted', handleAssignmentDeleted);
    socket.on('annotation_saved', handleAnnotationSaved);
    socket.on('original_content_updated', handleOriginalContentUpdated);

    return () => {
      socket.off('review_decision_saved', handleDecisionSaved);
      socket.off('review_assignment_created', handleAssignmentCreated);
      socket.off('review_assignment_deleted', handleAssignmentDeleted);
      socket.off('annotation_saved', handleAnnotationSaved);
      socket.off('original_content_updated', handleOriginalContentUpdated);
    };
  }, [currentUser?.id, currentUser?.role, t]);

  useEffect(() => {
    handleLoadNextRef.current = handleLoadNext;
  }, [handleLoadNext]);

  // Navigation helpers
  const currentIndex = items.findIndex((it) => it.id === activeItem?.id);
  const hasPrev = currentIndex > 0;
  const hasNext = (currentIndex >= 0 && currentIndex < items.length - 1) || canLoadMore;

  const goToPrev = useCallback(() => {
    if (hasPrev) {
      resetAutoFetch();
      setActiveItem(items[currentIndex - 1]);
    }
  }, [hasPrev, items, currentIndex]);

  const goToNext = useCallback(async () => {
    if (loadingMore || loading) return;
    resetAutoFetch();
    if (currentIndex >= 0 && currentIndex < items.length - 1) {
      setActiveItem(items[currentIndex + 1]);
    } else if (canLoadMore) {
      await handleLoadNext(true);
    }
  }, [currentIndex, items, canLoadMore, handleLoadNext, loadingMore, loading]);

  // Submit Approval
  const handleApprove = useCallback(async () => {
    if (!activeItem || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await saveReviewDecision({
        imageId: activeItem.id,
        decision: 'APPROVED',
        correctedContent: editedText,
      });

      toast.success(t('reviewer.toastApproved', { id: activeItem.id, defaultValue: `Image #${activeItem.id} approved as ground truth!` }));

      const updatedApprovedItem = {
        ...activeItem,
        status: 'APPROVED',
        correctedContent: editedText,
      };

      // In 'to_review' tab, remove from current list and transfer to 'reviewed' cache
      if (filter === 'to_review') {
        const remaining = items.filter((it) => it.id !== activeItem.id);
        setItems(remaining);
        const nextActive = hasNext ? items[currentIndex + 1] : remaining[0] || null;
        setActiveItem(nextActive);

        // Update in-memory tab caches
        if (tabsCacheRef.current.to_review?.items) {
          tabsCacheRef.current.to_review.items = tabsCacheRef.current.to_review.items.filter(
            (it) => it.id !== activeItem.id
          );
          if (tabsCacheRef.current.to_review.pagination) {
            const cachedTotal = Math.max(0, (tabsCacheRef.current.to_review.pagination.totalFiltered || 0) - 1);
            tabsCacheRef.current.to_review.pagination.totalFiltered = cachedTotal;
            tabsCacheRef.current.to_review.pagination.totalPages =
              Math.ceil(cachedTotal / (tabsCacheRef.current.to_review.pagination.limit || 10)) || 1;
          }
        }
        if (tabsCacheRef.current.reviewed?.items) {
          tabsCacheRef.current.reviewed.items = [
            updatedApprovedItem,
            ...tabsCacheRef.current.reviewed.items.filter((it) => it.id !== activeItem.id),
          ];
          if (tabsCacheRef.current.reviewed.pagination) {
            const cachedTotal = (tabsCacheRef.current.reviewed.pagination.totalFiltered || 0) + 1;
            tabsCacheRef.current.reviewed.pagination.totalFiltered = cachedTotal;
            tabsCacheRef.current.reviewed.pagination.totalPages =
              Math.ceil(cachedTotal / (tabsCacheRef.current.reviewed.pagination.limit || 10)) || 1;
          }
        }
      } else {
        setItems((prev) =>
          prev.map((it) => (it.id === activeItem.id ? updatedApprovedItem : it))
        );
        if (hasNext) {
          setActiveItem(items[currentIndex + 1]);
        }
      }

      setStats((prev) => ({
        ...prev,
        toReview: Math.max(0, (prev.toReview || prev.pending || 0) - 1),
        reviewed: (prev.reviewed || prev.approved || 0) + 1,
        pending: Math.max(0, (prev.toReview || prev.pending || 0) - 1),
        approved: (prev.reviewed || prev.approved || 0) + 1,
      }));
    } catch (err) {
      console.error('Approval failed:', err);
      toast.error(t('reviewer.toastFailedApprove', { error: err.response?.data?.message || 'Failed to approve image.' }));
    } finally {
      setIsSubmitting(false);
    }
  }, [activeItem, isSubmitting, editedText, t, filter, items, hasNext, currentIndex]);

  // Submit Request Revision
  const handleRequestRevision = async () => {
    if (!activeItem || isSubmitting) return;
    if (!revisionNotes.trim()) {
      toast.error(t('reviewer.toastSpecifyRevision', 'Please specify what needs revision.'));
      return;
    }

    setIsSubmitting(true);
    try {
      await saveReviewDecision({
        imageId: activeItem.id,
        decision: 'NEEDS_REVISION',
        notes: revisionNotes.trim(),
      });

      toast.success(t('reviewer.toastRevision', { id: activeItem.id, defaultValue: `Image #${activeItem.id} marked for revision.` }));

      const updatedRevisedItem = {
        ...activeItem,
        status: 'NEEDS_REVISION',
        reviewNotes: revisionNotes.trim(),
      };

      // In 'to_review' tab, remove from current list and leaves reviewer queue
      if (filter === 'to_review') {
        const remaining = items.filter((it) => it.id !== activeItem.id);
        setItems(remaining);
        const nextActive = hasNext ? items[currentIndex + 1] : remaining[0] || null;
        setActiveItem(nextActive);

        if (tabsCacheRef.current.to_review?.items) {
          tabsCacheRef.current.to_review.items = tabsCacheRef.current.to_review.items.filter(
            (it) => it.id !== activeItem.id
          );
          if (tabsCacheRef.current.to_review.pagination) {
            const cachedTotal = Math.max(0, (tabsCacheRef.current.to_review.pagination.totalFiltered || 0) - 1);
            tabsCacheRef.current.to_review.pagination.totalFiltered = cachedTotal;
            tabsCacheRef.current.to_review.pagination.totalPages =
              Math.ceil(cachedTotal / (tabsCacheRef.current.to_review.pagination.limit || 10)) || 1;
          }
        }
      } else {
        setItems((prev) =>
          prev.map((it) => (it.id === activeItem.id ? updatedRevisedItem : it))
        );
        if (hasNext) {
          setActiveItem(items[currentIndex + 1]);
        }
      }

      setIsRevisionModalOpen(false);
      setRevisionNotes('');

      setStats((prev) => ({
        ...prev,
        toReview: Math.max(0, (prev.toReview || prev.pending || 0) - 1),
        pending: Math.max(0, (prev.toReview || prev.pending || 0) - 1),
      }));
    } catch (err) {
      console.error('Revision request failed:', err);
      toast.error(t('reviewer.toastFailedRevision', { error: err.response?.data?.message || 'Failed to submit revision request.' }));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Prevent browser "Save Page As (.html)" dialog on Ctrl+S / Cmd+S (works on EN & Khmer keyboards)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyS' || e.key.toLowerCase() === 's')) {
        e.preventDefault();
        return;
      }

      // Avoid shortcuts if typing in notes modal
      if (isRevisionModalOpen) return;

      // Ctrl + Enter or Cmd + Enter -> Approve
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleApprove();
      }

      // Keyboard shortcuts for Next / Previous:
      // 1. Alt + ArrowLeft / Alt + ArrowRight works from anywhere (even when focused in textarea)
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPrev();
        return;
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goToNext();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeItem, hasNext, hasPrev, isRevisionModalOpen, editedText, goToNext, goToPrev, handleApprove]);

  // Smooth-scroll active item back into view when sidebar opens or selection changes
  useEffect(() => {
    if (activeItem?.id && !isSidebarCollapsed) {
      const el = document.getElementById(`rev-item-${activeItem.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [activeItem?.id, isSidebarCollapsed]);

  return (
    <div className="reviewer-container">
      {/* Topbar */}
      <header className="reviewer-topbar">
        <div className="reviewer-brand">
          <button
            type="button"
            className="reviewer-sidebar-toggle-btn"
            onClick={toggleSidebar}
            title={
              isSidebarCollapsed
                ? t('reviewer.showSidebar', 'Show sidebar (Ctrl+B)')
                : t('reviewer.hideSidebar', 'Hide sidebar (Ctrl+B)')
            }
            aria-label={
              isSidebarCollapsed
                ? t('reviewer.showSidebar', 'Show sidebar (Ctrl+B)')
                : t('reviewer.hideSidebar', 'Hide sidebar (Ctrl+B)')
            }
            aria-expanded={!isSidebarCollapsed}
          >
            {isSidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <h1 className="reviewer-title">
            {isAdmin ? t('reviewer.adminWorkspaceTitle', 'Admin Review Workspace') : t('reviewer.workspaceTitle', 'Peer Review Workspace')}
          </h1>

          {isAdmin && selectedAnnotatorId && (
            <div className="reviewer-topbar-breadcrumb-wrap">
              <span className="reviewer-breadcrumb-sep">/</span>
              <span className="reviewer-breadcrumb-name">
                {activeAnnotatorInfo?.name || availableAnnotators.find((a) => String(a.id) === String(selectedAnnotatorId))?.name || 'Annotator'}
              </span>
            </div>
          )}
        </div>

        {/* Global Review Stats in Workspace (only when an annotator is selected or peer reviewer) */}
        {(!isAdmin || selectedAnnotatorId) && (
          <div className="reviewer-topbar-center">
            <div className="reviewer-stats">
              <div className="stat-item" title={t('reviewer.totalTooltip', 'Total assigned image range')}>
                <span>{t('reviewer.total', 'Total:')}</span>
                <span className="stat-value">{stats.total.toLocaleString()}</span>
              </div>
              <span className="stat-divider">|</span>
              <div className="stat-item" title={t('reviewer.toReviewTooltip', 'Images awaiting your review')}>
                <span>{t('reviewer.toReview', 'To Review:')}</span>
                <span className="stat-value pending">{(stats.toReview ?? stats.pending ?? 0).toLocaleString()}</span>
              </div>
              <span className="stat-divider">|</span>
              <div className="stat-item" title={t('reviewer.reviewedTooltip', 'Images approved by you')}>
                <span>{t('reviewer.reviewed', 'Reviewed:')}</span>
                <span className="stat-value highlight">{(stats.reviewed ?? stats.approved ?? 0).toLocaleString()}</span>
              </div>
              <span className="stat-divider">|</span>
              <div className="stat-item" title={t('reviewer.awaitingTooltip', 'Images awaiting annotator completion')}>
                <span>{t('reviewer.awaitingAnnotator', 'Awaiting Annotator:')}</span>
                <span className="stat-value awaiting">
                  {(stats.awaitingAnnotator ?? Math.max(0, stats.total - ((stats.toReview ?? stats.pending ?? 0) + (stats.reviewed ?? stats.approved ?? 0)))).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="reviewer-topbar-right">
          <div className="reviewer-topbar-actions">
            <ThemeToggle />
            <LanguageToggle />
          </div>

          {isAdmin ? (
            <button
              type="button"
              className="reviewer-nav-link"
              onClick={() => navigate('/admin')}
              title={t('reviewer.adminDashboard', 'Admin Dashboard')}
            >
              <ArrowLeft size={13} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
              <span>{t('reviewer.adminDashboard', 'Admin Dashboard')}</span>
            </button>
          ) : (
            <button
              type="button"
              className="reviewer-nav-link"
              onClick={() => navigate('/annotator')}
              title={t('reviewer.returnToAnnotator', 'Return to primary annotation workspace')}
            >
              <span>{t('reviewer.annotatorWorkspace', 'Annotator Workspace')}</span>
            </button>
          )}

          <button
            type="button"
            className="reviewer-logout-btn"
            onClick={handleLogout}
            title={t('reviewer.signOut', 'Sign Out')}
          >
            {t('reviewer.signOut', 'Sign Out')}
          </button>
        </div>
      </header>

      {/* Main Workspace Layout (Sidebar ALWAYS Visible) */}
      <div className="reviewer-layout">
        {/* Sidebar: Assigned Images List or Annotators Picker */}
        <ReviewerSidebar
          isCollapsed={isSidebarCollapsed}
          isAdmin={isAdmin}
          selectedAnnotatorId={selectedAnnotatorId}
          availableAnnotators={availableAnnotators}
          onSelectAnnotator={handleSelectAnnotator}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filter={filter}
          onFilterChange={handleFilterChange}
          stats={stats}
          loading={loading}
          loadingMore={loadingMore}
          items={items}
          activeItem={activeItem}
          onSelectItem={(it) => {
            resetAutoFetch();
            setActiveItem(it);
          }}
          pagination={pagination}
          canLoadMore={canLoadMore}
          sentinelRef={sentinelRef}
          autoFetchCount={autoFetchCount}
          onLoadMore={() => {
            resetAutoFetch();
            handleLoadNext();
          }}
          getStatusBadge={getStatusBadge}
        />

        {/* Central Workspace */}
        <main className="reviewer-main">
          {activeItem ? (
            <>
              <div
                className={`reviewer-content-split ${isResizing ? 'is-resizing' : ''}`}
                ref={splitContainerRef}
              >
                {/* Left: High-Res Image Viewer */}
                <section className="reviewer-image-panel">
                  <div className="reviewer-viewport-header">
                    <div className="rev-view-id-badge">
                      <span>{t('reviewer.cardImageIndex', { id: activeItem.id, defaultValue: `Image #${activeItem.id}` })}</span>
                      <span className="rev-view-path">({activeItem.path})</span>
                    </div>
                  </div>

                  <DocumentImageViewer
                    containerRef={canvasRef}
                    imageUrl={activeItem.imageUrl}
                    imageAlt={`OCR Page ${activeItem.id}`}
                    fallbackContent={
                      <div className="text-sm" style={{ color: 'var(--muted)' }}>
                        {t('reviewer.loadingDocImage', 'Loading document image...')}
                      </div>
                    }
                    zoom={zoom}
                    pan={pan}
                    isDragging={isDragging}
                    onMouseDownPan={handleMouseDownPan}
                    onDoubleClick={handleCanvasDoubleClick}
                    onZoomIn={handleZoomIn}
                    onZoomOut={handleZoomOut}
                    onResetZoom={handleResetZoom}
                    labels={{
                      zoomOutTitle: t('reviewer.zoomOutTip', 'Zoom Out (- or Scroll Down)'),
                      zoomInTitle: t('reviewer.zoomInTip', 'Zoom In (+ or Scroll Up)'),
                      resetZoomTitle: t('reviewer.resetZoomTip', 'Reset to 100% (0)'),
                      fitTitle: t('reviewer.fitTip', 'Fit Image (Reset)'),
                      fitLabel: t('reviewer.btnFit', 'Fit'),
                    }}
                    classes={{
                      panel: 'reviewer-canvas-area',
                      dragging: 'dragging',
                      viewport: 'reviewer-img-viewport',
                      image: 'reviewer-image',
                      toolbar: 'reviewer-zoom-toolbar',
                      zoomBtn: 'rev-zoom-btn',
                      zoomLabelBtn: 'rev-zoom-label-btn',
                      zoomDivider: 'rev-zoom-divider',
                      fitBtn: 'rev-zoom-btn rev-fit-btn',
                    }}
                  />
                </section>

                {/* Resizer Divider Bar */}
                <div
                  className={`reviewer-resizer ${isResizing ? 'active' : ''}`}
                  onMouseDown={handleMouseDownResize}
                  title={t('reviewer.dragToResize', 'Drag to resize panels')}
                />

                {/* Right: Side-by-Side Verification Cards */}
                <ReviewerVerifyPanel
                  width={textPanelWidth}
                  activeItem={activeItem}
                  editedText={editedText}
                  onEditedTextChange={setEditedText}
                  showOriginal={showOriginal}
                  onToggleOriginal={() => setShowOriginal((prev) => !prev)}
                  onOverwriteOriginal={handleOverwriteOriginal}
                  fontSize={fontSize}
                  onFontSizeChange={setFontSize}
                  hasPrev={hasPrev}
                  hasNext={hasNext}
                  loadingMore={loadingMore}
                  onPrev={goToPrev}
                  onNext={goToNext}
                  isSubmitting={isSubmitting}
                  onOpenRevisionModal={() => {
                    setRevisionNotes(activeItem.reviewNotes || '');
                    setIsRevisionModalOpen(true);
                  }}
                  onApprove={handleApprove}
                  getStatusBadge={getStatusBadge}
                />
              </div>
            </>
          ) : isAdmin && !selectedAnnotatorId ? (
            /* Admin Annotators Directory View when no annotator is chosen */
            <AdminAnnotatorHub
              availableAnnotators={availableAnnotators}
              filteredAnnotators={filteredAnnotators}
              isLoadingAnnotators={isLoadingAnnotators}
              annotatorSearch={annotatorSearch}
              onSearchChange={setAnnotatorSearch}
              hubFilter={hubFilter}
              onHubFilterChange={setHubFilter}
              onSelectAnnotator={handleSelectAnnotator}
            />
          ) : (
            <div className="reviewer-empty-workspace">
              {loading ? (
                <>
                  <Loader2 size={32} className="animate-spin" style={{ opacity: 0.7 }} />
                  <h3>{t('reviewer.loadingAssigned', 'Loading assigned images...')}</h3>
                </>
              ) : (
                <>
                  <FileCheck size={44} style={{ opacity: 0.3 }} />
                  <h3>{t('reviewer.noActiveImage', 'No image selected for review')}</h3>
                  <p>{t('reviewer.placeholderSelect', 'Select an image from the sidebar to begin peer review.')}</p>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Admin Annotator Picker Modal (used inside workspace for quick switching) */}
      <AnnotatorPickerModal
        isOpen={isAdmin && isAnnotatorPickerOpen}
        onClose={() => setIsAnnotatorPickerOpen(false)}
        selectedAnnotatorId={selectedAnnotatorId}
        annotatorSearch={annotatorSearch}
        onSearchChange={setAnnotatorSearch}
        isLoadingAnnotators={isLoadingAnnotators}
        filteredAnnotators={filteredAnnotators}
        onSelectAnnotator={handleSelectAnnotator}
      />

      {/* Modal for Request Revision */}
      <RequestRevisionModal
        isOpen={isRevisionModalOpen}
        onClose={() => setIsRevisionModalOpen(false)}
        activeItem={activeItem}
        revisionNotes={revisionNotes}
        onNotesChange={setRevisionNotes}
        isSubmitting={isSubmitting}
        onSubmit={handleRequestRevision}
      />
    </div>
  );
}
