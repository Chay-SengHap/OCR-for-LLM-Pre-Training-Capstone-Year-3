import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Check,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  FileCheck2,
  Clock,
  Sparkles,
} from 'lucide-react';
import api from '../../api.js';
import { socket } from '../../socket.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import LanguageToggle from '../../components/LanguageToggle.jsx';
import './Reviewer.css';

export default function Reviewer() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();

  // Data states
  const [items, setItems] = useState([]);
  const [activeItem, setActiveItem] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'needs_revision'
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, needsRevision: 0 });
  const [assignments, setAssignments] = useState([]);

  // Editing & decision states
  const [editedText, setEditedText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');

  // Canvas zoom & pan
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef(null);

  // Fetch images assigned for review
  const loadReviewImages = useCallback(async (selectId = null) => {
    setLoading(true);
    try {
      const res = await api.get('/images/reviews/assigned', {
        params: {
          filter,
          search: searchQuery.trim(),
          limit: 20,
        },
      });

      const fetched = res.data.items || [];
      setItems(fetched);
      setStats(res.data.stats || { total: 0, pending: 0, approved: 0, needsRevision: 0 });
      setAssignments(res.data.assignments || []);

      if (fetched.length > 0) {
        if (selectId) {
          const match = fetched.find((it) => it.id === selectId);
          setActiveItem(match || fetched[0]);
        } else if (!activeItem || !fetched.some((it) => it.id === activeItem.id)) {
          setActiveItem(fetched[0]);
        }
      } else {
        setActiveItem(null);
      }
    } catch (err) {
      console.error('Failed to load review images:', err);
      toast.error('Could not load images assigned for review.');
    } finally {
      setLoading(false);
    }
  }, [filter, searchQuery]);

  useEffect(() => {
    loadReviewImages();
  }, [loadReviewImages]);

  // Sync edited text when active item changes
  useEffect(() => {
    if (activeItem) {
      setEditedText(activeItem.correctedContent || activeItem.originalContent || '');
      setZoom(100);
      setPan({ x: 0, y: 0 });
    } else {
      setEditedText('');
    }
  }, [activeItem?.id]);

  // Real-time socket listener for review updates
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

    socket.on('review_decision_saved', handleDecisionSaved);
    return () => {
      socket.off('review_decision_saved', handleDecisionSaved);
    };
  }, []);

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

      toast.success(`Image #${activeItem.id} Approved as Ground Truth!`);

      // Update item in local list
      setItems((prev) =>
        prev.map((it) =>
          it.id === activeItem.id
            ? { ...it, status: 'APPROVED', correctedContent: editedText }
            : it
        )
      );

      // Advance to next image
      if (hasNext) {
        setActiveItem(items[currentIndex + 1]);
      }
    } catch (err) {
      console.error('Approval failed:', err);
      toast.error(err.response?.data?.message || 'Failed to approve image.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Request Revision
  const handleRequestRevision = async () => {
    if (!activeItem || isSubmitting) return;
    if (!revisionNotes.trim()) {
      toast.error('Please specify what needs revision.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/images/reviews/decision', {
        imageId: activeItem.id,
        decision: 'NEEDS_REVISION',
        notes: revisionNotes.trim(),
      });

      toast.success(`Image #${activeItem.id} marked for revision.`);

      setItems((prev) =>
        prev.map((it) =>
          it.id === activeItem.id
            ? { ...it, status: 'NEEDS_REVISION', reviewNotes: revisionNotes.trim() }
            : it
        )
      );

      setIsRevisionModalOpen(false);
      setRevisionNotes('');

      // Advance to next image
      if (hasNext) {
        setActiveItem(items[currentIndex + 1]);
      }
    } catch (err) {
      console.error('Revision request failed:', err);
      toast.error(err.response?.data?.message || 'Failed to submit revision request.');
    } finally {
      setIsSubmitting(false);
    }
  };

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

  // Zoom and Pan Handlers
  const handleZoomIn = () => setZoom((z) => Math.min(300, z + 25));
  const handleZoomOut = () => setZoom((z) => Math.max(50, z - 25));
  const handleResetZoom = () => {
    setZoom(100);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    panStartRef.current = { ...pan };
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: panStartRef.current.x + dx,
      y: panStartRef.current.y + dy,
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  return (
    <div className="reviewer-container">
      {/* Topbar */}
      <header className="reviewer-topbar">
        <div className="reviewer-brand">
          <FileCheck2 className="reviewer-brand-icon" />
          <h1 className="reviewer-title">
            Peer Review Workspace
            <span className="reviewer-badge">Quality Verification</span>
          </h1>
        </div>

        {/* Global Review Stats */}
        <div className="reviewer-stats-bar">
          <span className="rev-stat">
            Total: <strong>{stats.total}</strong>
          </span>
          <span>•</span>
          <span className="rev-stat">
            Approved: <strong className="approved">{stats.approved}</strong>
          </span>
          <span>•</span>
          <span className="rev-stat">
            Needs Revision: <strong className="revision">{stats.needsRevision}</strong>
          </span>
          <span>•</span>
          <span className="rev-stat">
            Pending: <strong className="pending">{stats.pending}</strong>
          </span>
        </div>

        <div className="reviewer-topbar-right">
          <ThemeToggle />
          <LanguageToggle />
          <button
            type="button"
            className="reviewer-back-btn"
            onClick={() => navigate('/annotator')}
            title="Return to primary annotation workspace"
          >
            <ArrowLeft size={14} />
            <span>Annotator Workspace</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <div className="reviewer-layout">
        {/* Sidebar: Assigned Images List */}
        <aside className="reviewer-sidebar">
          <div className="reviewer-sidebar-header">
            <div className="reviewer-search-wrap">
              <Search className="reviewer-search-icon" size={14} />
              <input
                type="text"
                className="reviewer-search-input"
                placeholder="Search ID or text..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="reviewer-filter-tabs">
              <button
                type="button"
                className={`reviewer-filter-btn ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`reviewer-filter-btn ${filter === 'pending' ? 'active' : ''}`}
                onClick={() => setFilter('pending')}
              >
                Pending
              </button>
              <button
                type="button"
                className={`reviewer-filter-btn ${filter === 'approved' ? 'active' : ''}`}
                onClick={() => setFilter('approved')}
              >
                Approved
              </button>
              <button
                type="button"
                className={`reviewer-filter-btn ${filter === 'needs_revision' ? 'active' : ''}`}
                onClick={() => setFilter('needs_revision')}
              >
                Revision
              </button>
            </div>
          </div>

          <div className="reviewer-list">
            {loading ? (
              <div className="p-4 text-center text-xs text-muted">Loading assigned images...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                No images matching this filter.
              </div>
            ) : (
              items.map((it) => {
                const isSelected = it.id === activeItem?.id;
                const statusClass =
                  it.status === 'APPROVED'
                    ? 'approved'
                    : it.status === 'NEEDS_REVISION'
                    ? 'needs_revision'
                    : 'pending';

                return (
                  <div
                    key={it.id}
                    className={`reviewer-item-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setActiveItem(it)}
                  >
                    <div className="rev-item-top">
                      <span className="rev-item-id">Image #{it.id}</span>
                      <span className={`rev-status-pill ${statusClass}`}>{it.status}</span>
                    </div>
                    <div className="rev-item-meta">
                      <span>Annotator: {it.annotatorName}</span>
                    </div>
                    <div className="rev-item-snippet" title={it.correctedContent || it.originalContent}>
                      {it.correctedContent || it.originalContent || '(No text)'}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Central Workspace: Viewer & Side-by-Side Review */}
        <main className="reviewer-main">
          {activeItem ? (
            <>
              <div className="reviewer-content-split">
                {/* Left: High-Res Image Viewer */}
                <section className="reviewer-image-panel">
                  <div className="reviewer-viewport-header">
                    <div className="rev-view-id-badge">
                      <span>Image #{activeItem.id}</span>
                      <span className="text-xs text-slate-400">({activeItem.path})</span>
                    </div>

                    <div className="rev-zoom-controls">
                      <button
                        type="button"
                        className="rev-zoom-btn"
                        onClick={handleZoomOut}
                        title="Zoom Out"
                      >
                        <ZoomOut size={14} />
                      </button>
                      <span className="rev-zoom-label">{zoom}%</span>
                      <button
                        type="button"
                        className="rev-zoom-btn"
                        onClick={handleZoomIn}
                        title="Zoom In"
                      >
                        <ZoomIn size={14} />
                      </button>
                      <button
                        type="button"
                        className="rev-zoom-btn"
                        onClick={handleResetZoom}
                        title="Reset View"
                      >
                        <RotateCcw size={13} />
                      </button>
                    </div>
                  </div>

                  <div
                    className={`reviewer-canvas-area ${isDragging ? 'dragging' : ''}`}
                    ref={canvasRef}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                  >
                    {activeItem.imageUrl ? (
                      <img
                        src={activeItem.imageUrl}
                        alt={`OCR Page ${activeItem.id}`}
                        className="reviewer-image"
                        style={{
                          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`,
                        }}
                        draggable={false}
                      />
                    ) : (
                      <div className="text-sm text-slate-400">Loading document image...</div>
                    )}
                  </div>
                </section>

                {/* Right: Side-by-Side Verification Cards */}
                <section className="reviewer-verify-panel">
                  <div className="reviewer-verify-header">
                    <div className="rev-annotator-info">
                      <span className="rev-annotator-name">
                        Annotator: {activeItem.annotatorName}
                      </span>
                      <span
                        className={`rev-status-pill ${
                          activeItem.status === 'APPROVED'
                            ? 'approved'
                            : activeItem.status === 'NEEDS_REVISION'
                            ? 'needs_revision'
                            : 'pending'
                        }`}
                      >
                        {activeItem.status}
                      </span>
                    </div>
                  </div>

                  {/* Feedback Banner if under revision */}
                  {activeItem.status === 'NEEDS_REVISION' && activeItem.reviewNotes && (
                    <div className="rev-notice-banner needs_revision">
                      <strong>Revision Feedback:</strong> {activeItem.reviewNotes}
                    </div>
                  )}

                  {activeItem.status === 'APPROVED' && (
                    <div className="rev-notice-banner approved">
                      <strong>Verified Ground Truth:</strong> This image has been approved for LLM dataset pre-training.
                    </div>
                  )}

                  <div className="rev-text-cards">
                    {/* Card 1: Raw OCR text */}
                    <div className="rev-card">
                      <span className="rev-card-title">Original OCR Text (Raw)</span>
                      <div className="rev-ocr-box">
                        {activeItem.originalContent || '(Original OCR text was empty)'}
                      </div>
                    </div>

                    {/* Card 2: Annotator's Corrected Text */}
                    <div className="rev-card">
                      <span className="rev-card-title">
                        Annotator's Transcribed Text (Review & Fast-Track Edits)
                      </span>
                      <textarea
                        className="rev-editor-textarea"
                        value={editedText}
                        onChange={(e) => setEditedText(e.target.value)}
                        placeholder="Ground truth text..."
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
                        title="Previous Image (←)"
                      >
                        <ChevronLeft size={14} />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        className="rev-btn-secondary"
                        onClick={goToNext}
                        disabled={!hasNext}
                        title="Next Image (→)"
                      >
                        <span>Next</span>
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
                        title="Send back for corrections (Alt+R)"
                      >
                        <AlertTriangle size={14} />
                        <span>Request Revision</span>
                      </button>

                      <button
                        type="button"
                        className="rev-btn-approve"
                        onClick={handleApprove}
                        disabled={isSubmitting}
                        title="Approve Ground Truth (Ctrl+Enter)"
                      >
                        <Check size={15} strokeWidth={2.4} />
                        <span>Approve & Next</span>
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-muted">
              Select an image from the sidebar to begin peer review.
            </div>
          )}
        </main>
      </div>

      {/* Modal for Request Revision */}
      {isRevisionModalOpen && (
        <div className="rev-modal-backdrop" onClick={() => setIsRevisionModalOpen(false)}>
          <div className="rev-modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="rev-modal-title">Request Revision for Image #{activeItem?.id}</h3>
            <p className="rev-modal-subtitle">
              Provide actionable notes for {activeItem?.annotatorName} detailing what corrections
              are needed before this transcription can be approved.
            </p>

            <textarea
              className="rev-notes-textarea"
              placeholder="e.g. Line 3 missing subscript consonant 'coeng ka', or mistranscribed character..."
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
                Cancel
              </button>
              <button
                type="button"
                className="rev-btn-revision"
                onClick={handleRequestRevision}
                disabled={isSubmitting || !revisionNotes.trim()}
              >
                Submit Revision Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
