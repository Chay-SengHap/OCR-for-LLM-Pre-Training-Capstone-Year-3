import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import WorkspaceSidebar from '../../../components/workspace/WorkspaceSidebar';

/**
 * Reviewer & Admin Review workspace sidebar adapter wrapping the shared WorkspaceSidebar.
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

  const mappedItems = useMemo(
    () =>
      items.map((it) => ({
        id: it.id,
        title: t('reviewer.cardImageIndex', { id: it.id, defaultValue: `Image #${it.id}` }),
        badge: getStatusBadge ? getStatusBadge(it.status, t) : { label: it.status, className: '' },
        imageUrl: it.imageUrl,
        filename: it.path ? it.path.split('/').pop() : '',
        path: it.path,
        bookId: it.bookId,
        subtitle: t('reviewer.annotatorLabel', {
          name: it.annotatorName,
          defaultValue: `Annotator: ${it.annotatorName}`,
        }),
        snippet: it.correctedContent || it.originalContent || t('reviewer.noText', '(No text)'),
        raw: it,
      })),
    [items, getStatusBadge, t]
  );

  const topSlot = isAdmin ? (
    <div className="reviewer-sidebar-ann-selector">
      <label className="reviewer-sidebar-ann-label">
        <span>{t('reviewer.annotator', 'Annotator')}</span>
      </label>
      <select
        className="reviewer-sidebar-select"
        value={selectedAnnotatorId}
        onChange={(e) => onSelectAnnotator?.(e.target.value)}
      >
        <option value="">{t('reviewer.chooseAnnotatorOption', '-- Select Annotator --')}</option>
        {availableAnnotators.map((ann) => (
          <option key={ann.id} value={ann.id}>
            {ann.name} (@{ann.username}) {Number(ann.toReviewCount) > 0 ? `• ${ann.toReviewCount} to review` : ''}
          </option>
        ))}
      </select>
    </div>
  ) : null;

  const emptyText =
    filter === 'to_review'
      ? t('reviewer.noPendingReviews', 'No images waiting for review for this annotator.')
      : t('reviewer.noApprovedReviews', 'No approved images for this annotator yet.');

  const totalCount = pagination.totalFiltered || 0;

  return (
    <WorkspaceSidebar
      isCollapsed={isCollapsed}
      topSlot={topSlot}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      searchPlaceholder={t('reviewer.searchPlaceholder', 'Search by index, image path, or book ID...')}
      searchClearLabel={t('annotator.searchClear', 'Clear search')}
      tabs={[
        {
          key: 'to_review',
          label: t('reviewer.tabToReview', {
            count: stats.toReview ?? stats.pending ?? 0,
            defaultValue: `To Review (${stats.toReview ?? stats.pending ?? 0})`,
          }),
        },
        {
          key: 'reviewed',
          label: t('reviewer.tabReviewed', {
            count: stats.reviewed ?? stats.approved ?? 0,
            defaultValue: `Reviewed (${stats.reviewed ?? stats.approved ?? 0})`,
          }),
        },
      ]}
      activeTab={filter}
      onTabChange={onFilterChange}
      infoLeft={
        loading
          ? t('common.loading', 'Loading...')
          : t('annotator.imagesFound', { count: totalCount, defaultValue: `${totalCount} images found` })
      }
      infoRight={t('annotator.batchSize', { size: pagination.limit || 10, defaultValue: `Batch: ${pagination.limit || 10} per page` })}
      loading={loading}
      loadingText={t('reviewer.loadingAssigned', 'Loading assigned images...')}
      emptyText={emptyText}
      items={mappedItems}
      activeId={activeItem?.id ?? null}
      onSelectItem={onSelectItem}
      itemIdPrefix="rev-item-"
      canLoadMore={canLoadMore}
      sentinelRef={sentinelRef}
      loadingMore={loadingMore}
      loadingMoreText={t('annotator.loadingMore', 'Loading more...')}
      pagination={{
        loadedCount: items.length,
        totalCount,
        batchSize: 10,
        autoPaused: autoFetchCount >= 4,
        onLoadMore,
      }}
    />
  );
};

export default ReviewerSidebar;
