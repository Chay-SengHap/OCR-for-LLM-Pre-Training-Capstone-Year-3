import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import WorkspaceSidebar from '../../../components/workspace/WorkspaceSidebar';

/**
 * Annotator workspace sidebar adapter wrapping the shared WorkspaceSidebar.
 */
export const AnnotatorSidebar = ({
  isCollapsed = false,
  searchQuery = '',
  onSearchChange,
  isOutOfRange = false,
  searchedIndex = null,
  assignedRanges = [],
  filter = 'unsaved',
  onFilterChange,
  stats = { total: 0, completed: 0, unsaved: 0 },
  pagination = { page: 1, limit: 10, totalFiltered: 0, totalPages: 1 },
  loading = false,
  loadingMore = false,
  displayedItems = [],
  activeKey = null,
  onSelectItem,
  canLoadMore = false,
  sentinelRef = null,
  autoFetchCount = 0,
  onLoadMore,
  onImageError,
  getItemStatus,
}) => {
  const { t } = useTranslation();

  const mappedItems = useMemo(
    () =>
      displayedItems.map((item) => ({
        id: item.id,
        title: t('annotator.cardImageIndex', { id: item.id }),
        badge: getItemStatus ? getItemStatus(item) : { label: 'PENDING', className: 'pending' },
        imageUrl: item.imageUrl,
        filename: item.filename,
        path: item.path,
        bookId: item.bookId,
        snippet: item.corrected_output || item.originalText || '',
        raw: item,
      })),
    [displayedItems, getItemStatus, t]
  );

  const noticeSlot = isOutOfRange ? (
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
  ) : null;

  const emptyText =
    assignedRanges.length === 0
      ? t('annotator.emptyNoAssignments')
      : filter === 'unsaved' && stats.unsaved === 0
      ? t('annotator.allSavedPraise')
      : t('annotator.emptyFilterList', {
          filter: filter === 'unsaved' ? t('annotator.statusPending') : t('annotator.statusCorrected'),
        });

  return (
    <WorkspaceSidebar
      isCollapsed={isCollapsed}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      searchPlaceholder={t('annotator.searchPlaceholder')}
      searchClearLabel={t('annotator.searchClear')}
      noticeSlot={noticeSlot}
      tabs={[
        { key: 'unsaved', label: t('annotator.tabUnsaved', { count: stats.unsaved }) },
        { key: 'saved', label: t('annotator.tabSaved', { count: stats.completed }) },
      ]}
      activeTab={filter}
      onTabChange={onFilterChange}
      infoLeft={loading ? t('common.loading') : t('annotator.imagesFound', { count: pagination.totalFiltered })}
      infoRight={t('annotator.batchSize', { size: pagination.limit || 10 })}
      loading={loading}
      loadingText={t('annotator.loadingInitial')}
      emptyText={emptyText}
      items={mappedItems}
      activeId={activeKey}
      onSelectItem={(item) => onSelectItem?.(item.id)}
      itemIdPrefix="item-"
      onImageError={onImageError}
      canLoadMore={canLoadMore}
      sentinelRef={sentinelRef}
      loadingMore={loadingMore}
      loadingMoreText={t('annotator.loadingMore')}
      pagination={{
        loadedCount: displayedItems.length,
        totalCount: pagination.totalFiltered || 0,
        batchSize: 10,
        autoPaused: autoFetchCount >= 4,
        onLoadMore,
      }}
    />
  );
};

export default AnnotatorSidebar;
