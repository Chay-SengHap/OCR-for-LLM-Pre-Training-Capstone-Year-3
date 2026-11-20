import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  RotateCcw,
  Search,
  ChevronLeft,
  ChevronRight,
  Shield,
  Users,
  X,
  CheckCircle2,
  FileCheck,
  ArrowLeft,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import api from '../../api.js';
import { socket } from '../../socket.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import LanguageToggle from '../../components/LanguageToggle.jsx';
import SidebarPagination from '../../components/SidebarPagination.jsx';
import StructuredEditor from '../../components/StructuredEditor.jsx';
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

// User avatar with initials
function Avatar({ name = '', size = 36, className = '' }) {
  const initials = useMemo(() => {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [name]);

  return (
    <div
      className={`rev-avatar ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        fontSize: `${Math.round(size * 0.38)}px`,
      }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [fontSize, setFontSize] = useState(15);

  // Canvas zoom & pan
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const zoomRef = useRef(100);
  const panRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef(null);

  // Split panel resizing
  const [textPanelWidth, setTextPanelWidth] = useState(480);
  const [isResizing, setIsResizing] = useState(false);
  const splitContainerRef = useRef(null);

  // Sidebar collapse state
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('reviewer_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('reviewer_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  // Load available annotators for Admin review selector
  const fetchAnnotatorsForReview = useCallback(async () => {
    if (!isAdmin) return [];
    try {
      const res = await api.get('/admin/annotators/for-review');
      const list = res.data.annotators || [];
      setAvailableAnnotators(list);
      return list;
    } catch (err) {
      console.error('Failed to load annotators for review:', err);
      return [];
    } finally {
      setIsLoadingAnnotators(false);
    }
  }, [isAdmin]);

  // Fetch images assigned for review with cumulative pagination support
  const loadReviewImages = useCallback(async ({
    targetPage = 1,
    isAppend = false,
    selectId = null,
    targetFilter = filter,
    isSilent = false,
    targetAnnotatorId = selectedAnnotatorIdRef.current,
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
        setLoading(true);
      }
    }
    try {
      const res = await api.get('/images/reviews/assigned', {
        params: {
          page: targetPage,
          limit: 10,
          filter: targetFilter,
          search: searchQuery.trim(),
          ...(isAdmin && targetAnnotatorId ? { annotatorId: targetAnnotatorId } : {}),
        },
      });

      if (res.data.requiresSelection) {
        setItems([]);
        setActiveItem(null);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      if (res.data.annotator) {
        setActiveAnnotatorInfo(res.data.annotator);
      }

      const fetched = res.data.items || [];
      const newStats = res.data.stats || { total: 0, toReview: 0, reviewed: 0, awaitingAnnotator: 0, pending: 0, approved: 0 };
      const newPagination = res.data.pagination || { page: targetPage, limit: 10, totalFiltered: 0, totalPages: 1 };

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
          if (!searchQuery.trim()) {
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
        setItems((prev) => {
          const existingIds = new Set(prev.map((it) => it.id));
          const uniqueNew = fetched.filter((it) => !existingIds.has(it.id));
          const updated = [...prev, ...uniqueNew];
          if (!searchQuery.trim()) {
            tabsCacheRef.current[targetFilter] = {
              items: updated,
              page: targetPage,
              pagination: newPagination,
              activeItem,
              stats: newStats,
            };
          }
          return updated;
        });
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

        if (!searchQuery.trim()) {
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
      setAssignments(res.data.assignments || []);
    } catch (err) {
      console.error('Failed to load review images:', err);
      if (!isSilent) {
        toast.error(t('reviewer.toastLoadError', 'Could not load images assigned for review.'));
      }
    } finally {
      if (!isSilent) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [filter, searchQuery, isAdmin]);

  // Load next batch of review images without replacing existing ones
  const handleLoadNext = async () => {
    if (loadingMore || loading) return;
    const nextPage = page + 1;
    await loadReviewImages({
      targetPage: nextPage,
      isAppend: true,
      targetFilter: filter,
      targetAnnotatorId: selectedAnnotatorId,
    });
  };

  // Instant in-memory tab switching (0 network calls when cached)
  const handleFilterChange = (newFilter) => {
    if (newFilter === filter) return;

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

  // Main loader when annotator selection or role changes
  useEffect(() => {
    let cancelled = false;
    if (isAdmin) {
      api.get('/admin/annotators/for-review')
        .then((res) => {
          if (!cancelled) setAvailableAnnotators(res.data.annotators || []);
        })
        .catch((err) => {
          console.error('Failed to load annotators for review:', err);
        })
        .finally(() => {
          if (!cancelled) setIsLoadingAnnotators(false);
        });

      if (!selectedAnnotatorId) {
        navigate('/admin', { replace: true });
        return;
      }
    }
    tabsCacheRef.current = { to_review: null, reviewed: null };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadReviewImages({ targetPage: 1, isAppend: false, targetAnnotatorId: selectedAnnotatorId });
    return () => {
      cancelled = true;
    };
  }, [selectedAnnotatorId, isAdmin, loadReviewImages]);

  // Search input filter
  useEffect(() => {
    if (isAdmin && !selectedAnnotatorId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadReviewImages({ targetPage: 1, isAppend: false, targetAnnotatorId: selectedAnnotatorId });
  }, [searchQuery, isAdmin, selectedAnnotatorId, loadReviewImages]);

  const handleSelectAnnotator = (annId) => {
    setSearchParams({ annotatorId: String(annId) });
    setIsAnnotatorPickerOpen(false);
  };

  const handleBackToHub = () => {
    navigate('/admin');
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
      setZoom(100);
      setPan({ x: 0, y: 0 });
    } else {
      setEditedText('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id]);

  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);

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
      loadReviewImages({ isSilent: true });
    };

    const handleAssignmentDeleted = () => {
      loadReviewImages({ isSilent: true });
    };

    // Silent WebSocket sync when an annotator saves an image:
    // Updates counters and list without showing annoying toasts
    const handleAnnotationSaved = (data) => {
      const inRange = assignmentsRef.current.some(
        (a) => data?.imageId >= a.startIndex && data?.imageId <= a.endIndex
      );
      if (inRange || currentUser?.role === 'ADMIN') {
        loadReviewImages({ isSilent: true, targetFilter: filterRef.current });
      }
    };

    socket.on('review_decision_saved', handleDecisionSaved);
    socket.on('review_assignment_created', handleAssignmentCreated);
    socket.on('review_assignment_deleted', handleAssignmentDeleted);
    socket.on('annotation_saved', handleAnnotationSaved);

    return () => {
      socket.off('review_decision_saved', handleDecisionSaved);
      socket.off('review_assignment_created', handleAssignmentCreated);
      socket.off('review_assignment_deleted', handleAssignmentDeleted);
      socket.off('annotation_saved', handleAnnotationSaved);
    };
  }, [currentUser?.id, currentUser?.role, loadReviewImages, t]);

  // Navigation helpers
  const currentIndex = items.findIndex((it) => it.id === activeItem?.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < items.length - 1;

  const goToPrev = () => {
    if (hasPrev) {
      setActiveItem(items[currentIndex - 1]);
    }
  };

  const goToNext = () => {
    if (hasNext) {
      setActiveItem(items[currentIndex + 1]);
    }
  };

  // Submit Approval
  const handleApprove = async () => {
    if (!activeItem || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await api.post('/images/reviews/decision', {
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
        }
        if (tabsCacheRef.current.reviewed?.items) {
          tabsCacheRef.current.reviewed.items = [
            updatedApprovedItem,
            ...tabsCacheRef.current.reviewed.items.filter((it) => it.id !== activeItem.id),
          ];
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
  };

  // Submit Request Revision
  const handleRequestRevision = async () => {
    if (!activeItem || isSubmitting) return;
    if (!revisionNotes.trim()) {
      toast.error(t('reviewer.toastSpecifyRevision', 'Please specify what needs revision.'));
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/images/reviews/decision', {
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

  // Split panel resizing
  const handleMouseDownResize = (e) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing || !splitContainerRef.current) return;
      const containerRect = splitContainerRef.current.getBoundingClientRect();
      const newWidth = containerRect.right - e.clientX;
      if (newWidth > 280 && newWidth < containerRect.width - 250) {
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

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Avoid shortcuts if typing in notes modal
      if (isRevisionModalOpen) return;

      // Ctrl + Enter or Cmd + Enter -> Approve
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleApprove();
      }

      // Alt + R -> Open Revision modal
      if (e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        setIsRevisionModalOpen(true);
      }

      // Navigation when not typing in textarea
      if (e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') {
        if (e.key === 'ArrowLeft') {
          goToPrev();
        } else if (e.key === 'ArrowRight') {
          goToNext();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeItem, hasNext, hasPrev, isRevisionModalOpen, editedText]);

  // Keyboard shortcut: Ctrl + B (or Cmd + B) to immediately toggle sidebar
  useEffect(() => {
    const handleToggleSidebarKeyDown = (e) => {
      if (isRevisionModalOpen || isAnnotatorPickerOpen || e.repeat) return;
      const isBKey = e.key.toLowerCase() === 'b' || (e.code === 'KeyB' && !/^[a-z]$/i.test(e.key));
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && isBKey) {
        e.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener('keydown', handleToggleSidebarKeyDown);
    return () => window.removeEventListener('keydown', handleToggleSidebarKeyDown);
  }, [isRevisionModalOpen, isAnnotatorPickerOpen, toggleSidebar]);

  // Smooth-scroll active item back into view when sidebar opens or selection changes
  useEffect(() => {
    if (activeItem?.id && !isSidebarCollapsed) {
      const el = document.getElementById(`rev-item-${activeItem.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [activeItem?.id, isSidebarCollapsed]);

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
    const container = canvasRef.current;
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
  }, [activeItem?.id]);

  // Pan via Mouse Dragging
  const handleMouseDownPan = (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.target.closest('button')) return;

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

  const handleCanvasDoubleClick = (e) => {
    if (e.target.closest('button')) return;
    handleResetZoom();
  };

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
        <aside
          className={`reviewer-sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}
          aria-hidden={isSidebarCollapsed}
        >
          <div className="reviewer-sidebar-header">
            {isAdmin && (
              <div className="reviewer-sidebar-ann-selector">
                <label className="reviewer-sidebar-ann-label">
                  <span>{t('reviewer.annotator', 'Annotator')}</span>
                </label>
                <select
                  className="reviewer-sidebar-select"
                  value={selectedAnnotatorId}
                  onChange={(e) => handleSelectAnnotator(e.target.value)}
                >
                  <option value="">{t('reviewer.chooseAnnotatorOption', '-- Select Annotator --')}</option>
                  {availableAnnotators.map((ann) => (
                    <option key={ann.id} value={ann.id}>
                      {ann.name} (@{ann.username}) {Number(ann.toReviewCount) > 0 ? `• ${ann.toReviewCount} to review` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="reviewer-search-wrap">
              <Search className="reviewer-search-icon" size={14} />
              <input
                type="text"
                className="reviewer-search-input"
                placeholder={t('reviewer.searchPlaceholder', 'Search by index (e.g. #102)...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="reviewer-filter-tabs">
              <button
                type="button"
                className={`reviewer-filter-btn ${filter === 'to_review' ? 'active' : ''}`}
                onClick={() => handleFilterChange('to_review')}
              >
                {t('reviewer.tabToReview', { count: stats.toReview ?? stats.pending ?? 0 })}
              </button>
              <button
                type="button"
                className={`reviewer-filter-btn ${filter === 'reviewed' ? 'active' : ''}`}
                onClick={() => handleFilterChange('reviewed')}
              >
                {t('reviewer.tabReviewed', { count: stats.reviewed ?? stats.approved ?? 0 })}
              </button>
            </div>
          </div>

          <div className="reviewer-list">
            {isAdmin && !selectedAnnotatorId ? (
              availableAnnotators.length === 0 ? (
                <div className="p-4 text-center text-xs text-muted">
                  {t('reviewer.loadingAnnotators', 'Loading annotators roster...')}
                </div>
              ) : (
                availableAnnotators.map((ann) => {
                  const toReview = Number(ann.toReviewCount) || 0;
                  return (
                    <div
                      key={ann.id}
                      className="reviewer-item-card"
                      onClick={() => handleSelectAnnotator(ann.id)}
                    >
                      <div className="rev-item-top">
                        <span className="rev-item-id">{ann.name}</span>
                        {toReview > 0 ? (
                          <span className="rev-status-pill needs_revision">{toReview} to review</span>
                        ) : (
                          <span className="rev-status-pill approved">{ann.approvedCount || 0} approved</span>
                        )}
                      </div>
                      <div className="rev-item-meta">
                        <span>@{ann.username}</span>
                        {ann.assignedRange && (
                          <>
                            <span>•</span>
                            <span>{ann.assignedRange}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )
            ) : loading ? (
              <div className="p-4 text-center text-xs text-muted">
                {t('reviewer.loadingAssigned', 'Loading assigned images...')}
              </div>
            ) : items.length === 0 ? (
              <div className="reviewer-list-empty">
                <span>
                  {filter === 'to_review'
                    ? t('reviewer.noPendingReviews', 'No images waiting for review for this annotator.')
                    : t('reviewer.noApprovedReviews', 'No approved images for this annotator yet.')}
                </span>
              </div>
            ) : (
              items.map((it) => {
                const isSelected = it.id === activeItem?.id;
                const badge = getStatusBadge(it.status, t);

                return (
                  <div
                    id={`rev-item-${it.id}`}
                    key={it.id}
                    className={`reviewer-item-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setActiveItem(it)}
                  >
                    <div className="rev-item-top">
                      <span className="rev-item-id">
                        {t('reviewer.cardImageIndex', { id: it.id, defaultValue: `Image #${it.id}` })}
                      </span>
                      <span className={`rev-status-pill ${badge.className}`}>{badge.label}</span>
                    </div>
                    <div className="rev-item-meta">
                      <span>{t('reviewer.annotatorLabel', { name: it.annotatorName, defaultValue: `Annotator: ${it.annotatorName}` })}</span>
                    </div>
                    <div className="rev-item-snippet">
                      {it.correctedContent || it.originalContent || t('reviewer.noText', '(No text)')}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <SidebarPagination
            loadedCount={items.length}
            totalCount={pagination.totalFiltered || 0}
            batchSize={10}
            loadingMore={loadingMore || loading}
            canLoadMore={items.length < (pagination.totalFiltered || 0)}
            onLoadMore={handleLoadNext}
          />
        </aside>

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

                  <div
                    className={`reviewer-canvas-area ${isDragging ? 'dragging' : ''}`}
                    ref={canvasRef}
                    onMouseDown={handleMouseDownPan}
                    onDoubleClick={handleCanvasDoubleClick}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <div
                      className="reviewer-img-viewport"
                      style={{
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`,
                        transformOrigin: 'center center',
                        transition: isDragging ? 'none' : 'transform 0.08s ease-out',
                      }}
                    >
                      {activeItem.imageUrl ? (
                        <img
                          src={activeItem.imageUrl}
                          alt={`OCR Page ${activeItem.id}`}
                          className="reviewer-image"
                          draggable={false}
                          onDragStart={(e) => e.preventDefault()}
                          onContextMenu={(e) => e.preventDefault()}
                        />
                      ) : (
                        <div className="text-sm" style={{ color: 'var(--muted)' }}>
                          {t('reviewer.loadingDocImage', 'Loading document image...')}
                        </div>
                      )}
                    </div>

                    {/* Floating Zoom Toolbar at the bottom of the image */}
                    <div className="reviewer-zoom-toolbar" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="rev-zoom-btn"
                        onClick={handleZoomOut}
                        title={t('reviewer.zoomOutTip', 'Zoom Out (- or Scroll Down)')}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="rev-zoom-label-btn"
                        onClick={handleResetZoom}
                        title={t('reviewer.resetZoomTip', 'Reset to 100% (0)')}
                      >
                        {zoom}%
                      </button>
                      <button
                        type="button"
                        className="rev-zoom-btn"
                        onClick={handleZoomIn}
                        title={t('reviewer.zoomInTip', 'Zoom In (+ or Scroll Up)')}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                      </button>
                      <span className="rev-zoom-divider" />
                      <button
                        type="button"
                        className="rev-zoom-btn rev-fit-btn"
                        onClick={handleResetZoom}
                        title={t('reviewer.fitTip', 'Fit Image (Reset)')}
                      >
                        <RotateCcw size={13} />
                        <span>{t('reviewer.btnFit', 'Fit')}</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Resizer Divider Bar */}
                <div
                  className={`reviewer-resizer ${isResizing ? 'active' : ''}`}
                  onMouseDown={handleMouseDownResize}
                  title={t('reviewer.dragToResize', 'Drag to resize panels')}
                />

                {/* Right: Side-by-Side Verification Cards */}
                <section
                  className="reviewer-verify-panel"
                  style={{ width: `${textPanelWidth}px` }}
                >
                  <div className="reviewer-verify-header">
                    <div className="rev-annotator-info">
                      <span className="rev-annotator-name">
                        {t('reviewer.annotatorLabel', { name: activeItem.annotatorName, defaultValue: `Annotator: ${activeItem.annotatorName}` })}
                      </span>
                      <span
                        className={`rev-status-pill ${getStatusBadge(activeItem.status, t).className}`}
                      >
                        {getStatusBadge(activeItem.status, t).label}
                      </span>
                      {activeItem.peerReviewerName && (
                        <span className="rev-peer-badge" title="Assigned Peer Reviewer">
                          <Users size={11} />
                          <span>Peer: {activeItem.peerReviewerName}</span>
                        </span>
                      )}
                      {activeItem.reviewerName && (
                        <span className="rev-reviewer-badge" title="Reviewed By">
                          <CheckCircle2 size={11} />
                          <span>By: {activeItem.reviewerName}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Feedback Banner if under revision */}
                  {activeItem.status === 'NEEDS_REVISION' && activeItem.reviewNotes && (
                    <div className="rev-notice-banner needs_revision">
                      <strong>{t('reviewer.revisionFeedback', 'Revision Feedback:')}</strong> {activeItem.reviewNotes}
                    </div>
                  )}

                  <div className="rev-text-cards">
                    {/* Header with Title and Toggle Original button */}
                    <div className="rev-editor-header-bar">
                      <span className="rev-card-title">
                        {t('reviewer.editorTitle', 'GROUND-TRUTH TEXT (KHMER)')}
                      </span>
                      <div className="rev-font-controls">
                        <button
                          type="button"
                          className="rev-btn-toggle-original"
                          onClick={() => setShowOriginal((prev) => !prev)}
                          title={showOriginal ? t('reviewer.hideOriginal', 'Hide Original OCR') : t('reviewer.showOriginal', 'Show Original OCR')}
                        >
                          {showOriginal ? t('reviewer.hideOriginal', 'Hide Original OCR') : t('reviewer.showOriginal', 'Show Original OCR')}
                        </button>
                        <button
                          type="button"
                          className="rev-font-btn"
                          onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                          title={t('annotator.decreaseFont', 'Decrease font size')}
                        >
                          A-
                        </button>
                        <button
                          type="button"
                          className="rev-font-btn"
                          onClick={() => setFontSize((s) => Math.min(32, s + 1))}
                          title={t('annotator.increaseFont', 'Increase font size')}
                        >
                          A+
                        </button>
                      </div>
                    </div>

                    {/* Collapsible Original OCR Reference Box */}
                    {showOriginal && (
                      <div className="rev-ocr-box">
                        <div className="rev-ocr-box-header">
                          <span className="rev-ocr-box-label">
                            {t('reviewer.originalOcrBoxLabel', 'Original OCR Output (Machine Reference)')}
                          </span>
                        </div>
                        <p className="rev-ocr-box-content">
                          {activeItem.originalContent || t('reviewer.originalEmpty', '(Original machine OCR text was empty)')}
                        </p>
                      </div>
                    )}

                    {/* Transcribed text editor that expands to fill panel */}
                    <div className="rev-editor-wrap">
                      <StructuredEditor
                        value={editedText}
                        onChange={setEditedText}
                        fontSize={fontSize}
                        placeholder={t('reviewer.placeholderGroundTruth', 'Ground truth text...')}
                      />
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="reviewer-footer">
                    <div className="rev-nav-group">
                      <button
                        type="button"
                        className="rev-btn-secondary"
                        onClick={goToPrev}
                        disabled={!hasPrev}
                        title={t('reviewer.prevTip', 'Previous Image (←)')}
                      >
                        <ChevronLeft size={14} />
                        <span>{t('reviewer.btnPrev', 'Prev')}</span>
                      </button>
                      <button
                        type="button"
                        className="rev-btn-secondary"
                        onClick={goToNext}
                        disabled={!hasNext}
                        title={t('reviewer.nextTip', 'Next Image (→)')}
                      >
                        <span>{t('reviewer.btnNext', 'Next')}</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    <div className="rev-action-group">
                      <button
                        type="button"
                        className="rev-btn-revision"
                        onClick={() => {
                          setRevisionNotes(activeItem.reviewNotes || '');
                          setIsRevisionModalOpen(true);
                        }}
                        disabled={isSubmitting}
                        title={t('reviewer.requestRevisionTip', 'Send back for corrections (Alt+R)')}
                      >
                        <span>{t('reviewer.btnRequestRevision', 'Request Revision')}</span>
                      </button>

                      <button
                        type="button"
                        className="rev-btn-approve"
                        onClick={handleApprove}
                        disabled={isSubmitting}
                        title={t('reviewer.approveNextTip', 'Approve Ground Truth (Ctrl+Enter)')}
                      >
                        <span>{t('reviewer.btnApproveNext', 'Approve & Next')}</span>
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            </>
          ) : isAdmin && !selectedAnnotatorId ? (
            /* Admin Annotators Directory View when no annotator is chosen */
            <div className="reviewer-main-annotators-view">
              <div className="reviewer-annotators-header">
                <h2>{t('reviewer.selectAnnotatorHeader', 'Select Annotator to Review')}</h2>
                <p>{t('reviewer.selectAnnotatorPrompt', 'Choose an annotator account to review their ground-truth transcriptions and verify dataset accuracy.')}</p>
              </div>

              {/* Filter and Search Bar */}
              <div className="reviewer-hub-filter-bar">
                <div className="reviewer-hub-search-box">
                  <Search size={15} className="reviewer-hub-search-icon" />
                  <input
                    type="text"
                    className="reviewer-hub-search-input"
                    placeholder={t('reviewer.searchAnnotatorsPlaceholder', 'Search annotators by name, username, or range...')}
                    value={annotatorSearch}
                    onChange={(e) => setAnnotatorSearch(e.target.value)}
                  />
                  {annotatorSearch && (
                    <button
                      type="button"
                      className="reviewer-hub-clear-search"
                      onClick={() => setAnnotatorSearch('')}
                      title="Clear search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="reviewer-hub-filter-chips">
                  <button
                    type="button"
                    className={`reviewer-hub-chip ${hubFilter === 'ALL' ? 'active' : ''}`}
                    onClick={() => setHubFilter('ALL')}
                  >
                    {t('reviewer.hubFilterAll', 'All Annotators')} ({availableAnnotators.length})
                  </button>
                  <button
                    type="button"
                    className={`reviewer-hub-chip ${hubFilter === 'PENDING' ? 'active' : ''}`}
                    onClick={() => setHubFilter('PENDING')}
                  >
                    {t('reviewer.hubFilterPending', 'Ready for Review')} ({availableAnnotators.filter((a) => (Number(a.toReviewCount) || 0) > 0).length})
                  </button>
                  <button
                    type="button"
                    className={`reviewer-hub-chip ${hubFilter === 'APPROVED' ? 'active' : ''}`}
                    onClick={() => setHubFilter('APPROVED')}
                  >
                    {t('reviewer.hubFilterApproved', 'Reviewed')} ({availableAnnotators.filter((a) => (Number(a.approvedCount) || 0) > 0).length})
                  </button>
                </div>
              </div>

              {/* Grid of Annotator Cards */}
              {isLoadingAnnotators ? (
                <div className="reviewer-hub-loading">
                  <div className="reviewer-hub-spinner" />
                  <span>{t('reviewer.loadingAnnotators', 'Loading annotators roster...')}</span>
                </div>
              ) : filteredAnnotators.length === 0 ? (
                <div className="reviewer-hub-empty">
                  <Users size={44} className="reviewer-hub-empty-icon" />
                  <h3>{t('reviewer.noAnnotatorsFound', 'No annotators match your search.')}</h3>
                  <p>Try clearing filters or search criteria.</p>
                </div>
              ) : (
                <div className="reviewer-hub-grid">
                  {filteredAnnotators.map((ann) => {
                    const toReview = Number(ann.toReviewCount) || 0;
                    const approved = Number(ann.approvedCount) || 0;
                    const assigned = Number(ann.assignedCount) || 0;
                    const progressPct = assigned > 0 ? Math.min(100, Math.round((approved / assigned) * 100)) : 0;

                    return (
                      <div
                        key={ann.id}
                        className={`reviewer-hub-card ${toReview > 0 ? 'has-pending' : ''}`}
                        onClick={() => handleSelectAnnotator(ann.id)}
                      >
                        <div className="reviewer-hub-card-header">
                          <Avatar name={ann.name || ann.username} size={42} />
                          <div className="reviewer-hub-card-user">
                            <div className="reviewer-hub-card-name-row">
                              <span className="reviewer-hub-card-name" title={ann.name}>{ann.name}</span>
                              <span className="reviewer-hub-card-handle">@{ann.username}</span>
                            </div>
                            <span className="reviewer-hub-card-range">
                              {ann.assignedRange ? `Range: ${ann.assignedRange}` : 'No Range Assigned'}
                            </span>
                          </div>
                        </div>

                        <div className="reviewer-hub-card-stats">
                          <span className={`reviewer-hub-pill to-review ${toReview > 0 ? 'is-active' : ''}`}>
                            <span className="reviewer-hub-pill-dot" />
                            <span className="reviewer-hub-pill-count">{toReview}</span>
                            <span>to review</span>
                          </span>
                          <span className="reviewer-hub-pill approved">
                            <span className="reviewer-hub-pill-count">{approved}</span>
                            <span>approved</span>
                          </span>
                        </div>

                        <div className="reviewer-hub-progress-wrap">
                          <div className="reviewer-hub-progress-track">
                            <div
                              className="reviewer-hub-progress-fill"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <div className="reviewer-hub-progress-labels">
                            <span>{t('reviewer.hubProgressVerified', { percent: progressPct, defaultValue: `${progressPct}% verified` })}</span>
                            <span>{approved} / {assigned} pages</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          className={`reviewer-hub-card-btn ${toReview > 0 ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectAnnotator(ann.id);
                          }}
                        >
                          {toReview > 0 ? (
                            <span>{t('reviewer.btnReviewSubmissions', 'Review Submissions')} ({toReview})</span>
                          ) : (
                            <>
                              <Search size={14} />
                              <span>{t('reviewer.btnInspectGroundTruth', 'Inspect Annotations')}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="reviewer-empty-workspace">
              <FileCheck size={44} style={{ opacity: 0.3 }} />
              <h3>{t('reviewer.noActiveImage', 'No image selected for review')}</h3>
              <p>{t('reviewer.placeholderSelect', 'Select an image from the sidebar to begin peer review.')}</p>
            </div>
          )}
        </main>
      </div>

      {/* Admin Annotator Picker Modal (used inside workspace for quick switching) */}
      {isAdmin && isAnnotatorPickerOpen && (
        <div
          className="rev-modal-backdrop"
          onClick={() => {
            if (selectedAnnotatorId) setIsAnnotatorPickerOpen(false);
          }}
        >
          <div className="rev-modal-content rev-annotator-picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rev-modal-header-row">
              <div>
                <h3 className="rev-modal-title flex items-center gap-2">
                  <Shield size={16} className="text-amber-400" />
                  <span>{t('reviewer.selectAnnotatorModalTitle', 'Select Annotator to Review')}</span>
                </h3>
                <p className="rev-modal-subtitle">
                  {t('reviewer.selectAnnotatorModalDesc', 'Choose an annotator account to inspect and review their submitted ground truth.')}
                </p>
              </div>
              {selectedAnnotatorId && (
                <button
                  type="button"
                  className="rev-btn-icon-close"
                  onClick={() => setIsAnnotatorPickerOpen(false)}
                  title={t('reviewer.close', 'Close')}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Search filter input */}
            <div className="rev-search-annotator-wrap">
              <Search size={14} className="rev-search-annotator-icon" />
              <input
                type="text"
                className="rev-search-annotator-input"
                placeholder={t('reviewer.searchAnnotatorsPlaceholder', 'Search annotators by name or username...')}
                value={annotatorSearch}
                onChange={(e) => setAnnotatorSearch(e.target.value)}
                autoFocus
              />
            </div>

            {/* Annotator List */}
            <div className="rev-annotator-list">
              {isLoadingAnnotators ? (
                <div className="p-8 text-center text-xs text-muted">
                  {t('reviewer.loadingAnnotators', 'Loading annotators roster...')}
                </div>
              ) : filteredAnnotators.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">
                  {t('reviewer.noAnnotatorsFound', 'No annotators match your search.')}
                </div>
              ) : (
                filteredAnnotators.map((ann) => {
                  const isCurrent = ann.id === selectedAnnotatorId;
                  return (
                    <div
                      key={ann.id}
                      className={`rev-annotator-card ${isCurrent ? 'is-selected' : ''}`}
                      onClick={() => handleSelectAnnotator(ann.id)}
                    >
                      <div className="rev-ann-card-main">
                        <div className="rev-ann-name-row">
                          <strong>{ann.name}</strong>
                          <span className="rev-ann-username">@{ann.username}</span>
                          <span className="rev-range-badge">{ann.assignedRange}</span>
                        </div>
                        <div className="rev-ann-badges-row">
                          <span className="rev-badge-stat to-review">
                            {ann.toReviewCount || 0} to review
                          </span>
                          <span className="rev-badge-stat approved">
                            {ann.approvedCount || 0} approved
                          </span>
                          {ann.needsRevisionCount > 0 && (
                            <span className="rev-badge-stat needs-revision">
                              {ann.needsRevisionCount} needs revision
                            </span>
                          )}
                          <span className="rev-ann-total-count">
                            Total: {ann.assignedCount || 0}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`rev-btn-select-ann ${isCurrent ? 'current' : ''}`}
                      >
                        {isCurrent ? t('reviewer.currentlyReviewing', 'Reviewing') : t('reviewer.btnSelect', 'Review')}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal for Request Revision */}
      {isRevisionModalOpen && (
        <div className="rev-modal-backdrop" onClick={() => setIsRevisionModalOpen(false)}>
          <div className="rev-modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="rev-modal-title">
              {t('reviewer.modalTitle', { id: activeItem?.id, defaultValue: `Request Revision for Image #${activeItem?.id}` })}
            </h3>
            <p className="rev-modal-subtitle">
              {t('reviewer.modalSubtitle', { name: activeItem?.annotatorName, defaultValue: `Provide actionable notes for ${activeItem?.annotatorName} detailing what corrections are needed before this transcription can be approved.` })}
            </p>

            <textarea
              className="rev-notes-textarea"
              placeholder={t('reviewer.modalNotesPlaceholder', "e.g. Line 3 missing subscript consonant 'coeng ka', or mistranscribed character...")}
              value={revisionNotes}
              onChange={(e) => setRevisionNotes(e.target.value)}
              autoFocus
            />

            <div className="rev-modal-actions">
              <button
                type="button"
                className="rev-btn-secondary"
                onClick={() => setIsRevisionModalOpen(false)}
              >
                {t('reviewer.btnCancel', 'Cancel')}
              </button>
              <button
                type="button"
                className="rev-btn-revision"
                onClick={handleRequestRevision}
                disabled={isSubmitting || !revisionNotes.trim()}
              >
                {t('reviewer.btnSubmitRevision', 'Submit Revision Request')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
