import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Users,
  FileCheck,
  X,
} from 'lucide-react';
import api from '../../../../api.js';
import { socket } from '../../../../socket.js';
import './ReviewTab.css';

// User avatar with initials
function Avatar({ name = '', size = 38, className = '' }) {
  const initials = useMemo(() => {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [name]);

  return (
    <div
      className={`rev-tab-avatar ${className}`}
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

export default function ReviewTab() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [availableAnnotators, setAvailableAnnotators] = useState([]);
  const [isLoadingAnnotators, setIsLoadingAnnotators] = useState(true);
  const [annotatorSearch, setAnnotatorSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED'

  // Load annotators roster for review
  const fetchAnnotators = useCallback(async () => {
    try {
      const res = await api.get('/admin/annotators/for-review');
      const list = res.data.annotators || [];
      setAvailableAnnotators(list);
    } catch (err) {
      console.error('Failed to load annotators roster:', err);
    } finally {
      setIsLoadingAnnotators(false);
    }
  }, []);

  useEffect(() => {
    fetchAnnotators();
  }, [fetchAnnotators]);

  // Real-time socket sync when annotations are submitted or reviewed
  useEffect(() => {
    const handleUpdate = () => {
      fetchAnnotators();
    };

    socket.on('annotation:saved', handleUpdate);
    socket.on('annotation:reviewed', handleUpdate);
    socket.on('assignment:created', handleUpdate);
    socket.on('assignment:deleted', handleUpdate);

    return () => {
      socket.off('annotation:saved', handleUpdate);
      socket.off('annotation:reviewed', handleUpdate);
      socket.off('assignment:created', handleUpdate);
      socket.off('assignment:deleted', handleUpdate);
    };
  }, [fetchAnnotators]);

  // Open the dedicated full-page review workspace for an annotator
  const handleInspectAnnotator = (annId) => {
    navigate(`/reviewer?annotatorId=${annId}`);
  };

  // Filter annotators by search query and status chip
  const filteredAnnotators = useMemo(() => {
    let list = availableAnnotators;
    if (hubFilter === 'PENDING') {
      list = list.filter((a) => (Number(a.toReviewCount) || 0) > 0);
    } else if (hubFilter === 'APPROVED') {
      list = list.filter((a) => (Number(a.approvedCount) || 0) > 0);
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

  return (
    <div className="rev-tab-container">
      <div className="rev-tab-roster-view">
        {/* Dashboard-Matching Filter Bar */}
        <div className="nd-card nd-filter-bar">
          <div className="nd-search-box">
            <Search size={15} className="nd-search-icon" />
            <input
              type="text"
              placeholder={t('dashboard.searchPlaceholder', 'Search annotator by name, email, or range...')}
              value={annotatorSearch}
              onChange={(e) => setAnnotatorSearch(e.target.value)}
            />
            {annotatorSearch && (
              <button
                type="button"
                className="nd-clear-search"
                onClick={() => setAnnotatorSearch('')}
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="nd-filter-group">
            <span className="nd-filter-label">{t('dashboard.status', 'Status')}:</span>
            <button
              type="button"
              className={`nd-filter-chip ${hubFilter === 'ALL' ? 'is-active' : ''}`}
              onClick={() => setHubFilter('ALL')}
            >
              {t('dashboard.statusAll', 'All')}
            </button>
            <button
              type="button"
              className={`nd-filter-chip ${hubFilter === 'PENDING' ? 'is-active' : ''}`}
              onClick={() => setHubFilter('PENDING')}
            >
              {t('reviewer.readyForReview', 'Ready for Review')}
            </button>
            <button
              type="button"
              className={`nd-filter-chip ${hubFilter === 'APPROVED' ? 'is-active' : ''}`}
              onClick={() => setHubFilter('APPROVED')}
            >
              {t('reviewer.reviewedStatus', 'Reviewed')}
            </button>
          </div>
        </div>

        {/* Content: Loading vs Empty vs Grid of Annotator Cards */}
        {isLoadingAnnotators ? (
          <div className="rev-tab-loading">
            <div className="rev-tab-spinner" />
            <span>{t('reviewer.loadingAnnotators', 'Loading annotators roster...')}</span>
          </div>
        ) : filteredAnnotators.length === 0 ? (
          <div className="rev-tab-empty">
            <Users size={38} style={{ opacity: 0.3 }} />
            <p>{t('reviewer.noAnnotatorsFound', 'No annotators match your search.')}</p>
          </div>
        ) : (
          <div className="rev-tab-grid">
            {filteredAnnotators.map((ann) => {
              const toReview = Number(ann.toReviewCount) || 0;
              const approved = Number(ann.approvedCount) || 0;
              const assigned = Number(ann.assignedCount) || 0;
              const progressPct = assigned > 0 ? Math.min(100, Math.round((approved / assigned) * 100)) : 0;

              return (
                <div
                  key={ann.id}
                  className={`rev-tab-card ${toReview > 0 ? 'has-pending' : ''}`}
                  onClick={() => handleInspectAnnotator(ann.id)}
                >
                  <div className="rev-tab-card-top">
                    <Avatar name={ann.name || ann.username} size={38} />
                    <div className="rev-tab-card-info">
                      <strong>{ann.name}</strong>
                      <span className="rev-tab-handle">@{ann.username}</span>
                    </div>
                    <span className="rev-tab-range-badge">
                      {ann.assignedRange ? `Range: ${ann.assignedRange}` : 'No Range'}
                    </span>
                  </div>

                  <div className="rev-tab-card-stats">
                    <span className={`rev-tab-badge to-review ${toReview > 0 ? 'active' : ''}`}>
                      {toReview} to review
                    </span>
                    <span className="rev-tab-badge approved">
                      {approved} approved
                    </span>
                  </div>

                  <div className="rev-tab-progress-wrap">
                    <div className="rev-tab-progress-track">
                      <div
                        className="rev-tab-progress-fill"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="rev-tab-progress-labels">
                      <span>{progressPct}% verified</span>
                      <span>{approved} / {assigned} pages</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`rev-tab-card-btn ${toReview > 0 ? 'primary' : 'secondary'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleInspectAnnotator(ann.id);
                    }}
                  >
                    {toReview > 0 ? (
                      <>
                        <FileCheck size={14} />
                        <span>Review Submissions ({toReview})</span>
                      </>
                    ) : (
                      <>
                        <Search size={14} />
                        <span>Inspect Annotations</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
