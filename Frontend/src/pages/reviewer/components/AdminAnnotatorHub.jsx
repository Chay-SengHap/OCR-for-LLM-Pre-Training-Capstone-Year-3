import { useTranslation } from 'react-i18next';
import { ArrowRight, Search, X, Users } from 'lucide-react';

export function Avatar({ name = '', size = 36, className = '' }) {
  const initials = (name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || '?';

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

/**
 * Admin view showing the full annotator directory grid, search, and status filters.
 */
export const AdminAnnotatorHub = ({
  availableAnnotators = [],
  filteredAnnotators = [],
  isLoadingAnnotators = false,
  annotatorSearch = '',
  onSearchChange,
  hubFilter = 'ALL',
  onHubFilterChange,
  onSelectAnnotator,
}) => {
  const { t } = useTranslation();

  return (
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
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {annotatorSearch && (
            <button
              type="button"
              className="reviewer-hub-clear-search"
              onClick={() => onSearchChange('')}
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
            onClick={() => onHubFilterChange('ALL')}
          >
            {t('reviewer.hubFilterAll', 'All Annotators')} ({availableAnnotators.length})
          </button>
          <button
            type="button"
            className={`reviewer-hub-chip ${hubFilter === 'PENDING' ? 'active' : ''}`}
            onClick={() => onHubFilterChange('PENDING')}
          >
            {t('reviewer.hubFilterPending', 'Ready for Review')} ({availableAnnotators.filter((a) => (Number(a.toReviewCount) || 0) > 0).length})
          </button>
          <button
            type="button"
            className={`reviewer-hub-chip ${hubFilter === 'APPROVED' ? 'active' : ''}`}
            onClick={() => onHubFilterChange('APPROVED')}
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
                onClick={() => onSelectAnnotator(ann.id)}
              >
                <div className="reviewer-hub-card-header">
                  <Avatar name={ann.name || ann.username} size={38} />
                  <div className="reviewer-hub-card-user">
                    <span className="reviewer-hub-card-name" title={ann.name}>{ann.name}</span>
                    <span className="reviewer-hub-card-handle">@{ann.username}</span>
                  </div>
                  <span className="reviewer-hub-card-range">
                    {ann.assignedRange ? ann.assignedRange : 'Unassigned'}
                  </span>
                </div>

                <div className="reviewer-hub-card-metrics">
                  <div className={`reviewer-hub-metric ${toReview > 0 ? 'has-value' : ''}`}>
                    <span className="reviewer-hub-metric-label">
                      <span className="reviewer-hub-dot pending" />
                      <span>{t('reviewer.hubToReview', 'To Review')}</span>
                    </span>
                    <strong className="reviewer-hub-metric-value">{toReview.toLocaleString()}</strong>
                  </div>

                  <div className={`reviewer-hub-metric ${approved > 0 ? 'has-approved' : ''}`}>
                    <span className="reviewer-hub-metric-label">
                      <span className="reviewer-hub-dot approved" />
                      <span>{t('reviewer.hubApproved', 'Verified')}</span>
                    </span>
                    <strong className="reviewer-hub-metric-value">{approved.toLocaleString()}</strong>
                  </div>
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
                    <span>{approved.toLocaleString()} / {assigned.toLocaleString()} pages</span>
                  </div>
                </div>

                <button
                  type="button"
                  className={`reviewer-hub-card-btn ${toReview > 0 ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectAnnotator(ann.id);
                  }}
                >
                  {toReview > 0 ? (
                    <>
                      <span>{t('reviewer.btnReviewSubmissions', 'Review Submissions')}</span>
                      <span className="reviewer-hub-btn-meta">
                        <span className="reviewer-hub-btn-count">{toReview.toLocaleString()}</span>
                        <ArrowRight size={14} />
                      </span>
                    </>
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
  );
};

export default AdminAnnotatorHub;
