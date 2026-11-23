import { useTranslation } from 'react-i18next';
import SidebarPagination from '../../../components/SidebarPagination';

/**
 * Annotator workspace sidebar: search, filter tabs, item cards with status pills,
 * infinite scroll sentinel, and cumulative pagination.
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

    return (
        <aside
            className={`annotator-sidebar ${isCollapsed ? 'collapsed' : ''}`}
            aria-hidden={isCollapsed}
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
                        maxLength={500}
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            className="sidebar-search-clear"
                            onClick={() => onSearchChange('')}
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
                        onClick={() => onFilterChange('unsaved')}
                    >
                        {t('annotator.tabUnsaved', { count: stats.unsaved })}
                    </button>
                    <button
                        type="button"
                        className={`filter-tab ${filter === 'saved' ? 'active' : ''}`}
                        onClick={() => onFilterChange('saved')}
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
                        const status = getItemStatus ? getItemStatus(item) : { label: 'PENDING', className: 'pending' };
                        return (
                            <div
                                id={`item-${item.id}`}
                                key={item.id}
                                className={`sidebar-item ${isActive ? 'active' : ''}`}
                                onClick={() => onSelectItem(item.id)}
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
                                        if (onImageError) onImageError(item);
                                        e.target.style.opacity = '0.3';
                                    }}
                                />
                                <div className="sidebar-item-meta">
                                    <div className="sidebar-item-top">
                                        <span className="sidebar-item-name">
                                            {t('annotator.cardImageIndex', { id: item.id })}
                                        </span>
                                        <span className={`annotator-status-pill ${status.className}`}>
                                            {status.label}
                                        </span>
                                    </div>
                                    {item.filename && (
                                        <div
                                            className="sidebar-item-path"
                                            title={`${item.path}\nBook: ${item.bookId}`}
                                            style={{ fontSize: 11, opacity: 0.6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'monospace' }}
                                        >
                                            {item.filename}
                                        </div>
                                    )}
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
                autoPaused={autoFetchCount >= 4}
                onLoadMore={onLoadMore}
            />
        </aside>
    );
};

export default AnnotatorSidebar;
