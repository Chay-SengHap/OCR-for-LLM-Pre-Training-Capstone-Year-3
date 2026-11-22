import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import SidebarPagination from '../../../components/SidebarPagination';

/**
 * Reviewer workspace sidebar: Admin annotator dropdown selector,
 * search input, filter tabs (to_review / reviewed), item cards with status badges,
 * and pagination.
 */
export const ReviewerSidebar = ({
  isCollapsed = false,
  isAdmin = false,
  selectedAnnotatorId = '',
  availableAnnotators = [],
  onSelectAnnotator,
  searchQuery = '',
  onSearchChange,
  filter = 'to_review',
  onFilterChange,
  stats = { toReview: 0, reviewed: 0, pending: 0, approved: 0 },
  loading = false,
  loadingMore = false,
  items = [],
  activeItem = null,
  onSelectItem,
  pagination = { page: 1, limit: 10, totalFiltered: 0, totalPages: 1 },
  canLoadMore = false,
  sentinelRef = null,
  autoFetchCount = 0,
  onLoadMore,
  getStatusBadge,
}) => {
  const { t } = useTranslation();

  return (
    <aside
      className={`reviewer-sidebar ${isCollapsed ? 'collapsed' : ''}`}
      aria-hidden={isCollapsed}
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
              onChange={(e) => onSelectAnnotator(e.target.value)}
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
            placeholder={t('reviewer.searchPlaceholder', 'Search by index, image path, or book ID...')}
            maxLength={500}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="reviewer-filter-tabs">
          <button
            type="button"
            className={`reviewer-filter-btn ${filter === 'to_review' ? 'active' : ''}`}
            onClick={() => onFilterChange('to_review')}
          >
            {t('reviewer.tabToReview', { count: stats.toReview ?? stats.pending ?? 0 })}
          </button>
          <button
            type="button"
            className={`reviewer-filter-btn ${filter === 'reviewed' ? 'active' : ''}`}
            onClick={() => onFilterChange('reviewed')}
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
                  onClick={() => onSelectAnnotator(ann.id)}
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
            const badge = getStatusBadge ? getStatusBadge(it.status, t) : { label: it.status, className: '' };

            return (
              <div
                id={`rev-item-${it.id}`}
                key={it.id}
                className={`reviewer-item-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectItem(it)}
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
                {it.path && (
                  <div
                    className="rev-item-path"
                    title={`${it.path}\nBook: ${it.bookId}`}
                    style={{ fontSize: 11, opacity: 0.6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'monospace' }}
                  >
                    {it.path.split('/').pop()}
                  </div>
                )}
                <div className="rev-item-snippet">
                  {it.correctedContent || it.originalContent || t('reviewer.noText', '(No text)')}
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
                <span className="text-xs opacity-75">{t('annotator.loadingMore', 'Loading more...')}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <SidebarPagination
        loadedCount={items.length}
        totalCount={pagination.totalFiltered || 0}
        batchSize={10}
        loadingMore={loadingMore || loading}
        canLoadMore={canLoadMore}
        autoPaused={autoFetchCount >= 4}
        onLoadMore={onLoadMore}
      />
    </aside>
  );
};

export default ReviewerSidebar;
