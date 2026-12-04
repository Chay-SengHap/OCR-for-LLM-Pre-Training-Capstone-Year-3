import { useTranslation } from 'react-i18next';
import SidebarPagination from '../SidebarPagination';
import './WorkspaceSidebar.css';

/**
 * Shared design-only workspace sidebar (used by Annotator, Reviewer, and Admin Review).
 * Receives all state, labels, and callbacks via props—no API calls or role logic inside.
 */
export const WorkspaceSidebar = ({
  isCollapsed = false,
  topSlot = null,
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  searchClearLabel = 'Clear search',
  noticeSlot = null,
  tabs = [],
  activeTab = '',
  onTabChange,
  infoLeft = '',
  infoRight = '',
  loading = false,
  loadingText = 'Loading...',
  emptyText = 'No items found.',
  items = [],
  activeId = null,
  onSelectItem,
  itemIdPrefix = 'item-',
  onImageError,
  canLoadMore = false,
  sentinelRef = null,
  loadingMore = false,
  loadingMoreText = 'Loading more...',
  pagination = { loadedCount: 0, totalCount: 0, batchSize: 10, autoPaused: false, onLoadMore: undefined },
}) => {
  const { t } = useTranslation();

  return (
    <aside
      className={`ws-sidebar ${isCollapsed ? 'collapsed' : ''}`}
      aria-hidden={isCollapsed}
    >
      <div className="ws-sidebar-controls">
        {topSlot}

        <div className="ws-search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="ws-search-input"
            placeholder={searchPlaceholder}
            maxLength={500}
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="ws-search-clear"
              onClick={() => onSearchChange?.('')}
              title={searchClearLabel}
              aria-label={searchClearLabel}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        {noticeSlot}

        {tabs.length > 0 && (
          <div className="ws-filter-tabs">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`ws-filter-tab ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => onTabChange?.(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="ws-sidebar-info">
        <span>{infoLeft}</span>
        <span className="text-xs opacity-75">{infoRight}</span>
      </div>

      <div className="ws-sidebar-list">
        {loading ? (
          <div className="ws-sidebar-empty">{loadingText}</div>
        ) : items.length === 0 ? (
          <div className="ws-sidebar-empty">{emptyText}</div>
        ) : (
          items.map((item) => {
            const isActive = item.id === activeId;
            const status = item.badge || { label: 'PENDING', className: 'pending' };
            return (
              <div
                id={`${itemIdPrefix}${item.id}`}
                key={item.id}
                className={`ws-sidebar-item ${isActive ? 'active' : ''}`}
                onClick={() => onSelectItem?.(item.raw ?? item)}
              >
                <img
                  src={item.imageUrl}
                  alt={`Image ${item.id}`}
                  className="ws-item-thumb"
                  loading="lazy"
                  decoding="async"
                  fetchPriority="low"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  onError={(e) => {
                    onImageError?.(item.raw ?? item);
                    e.target.style.opacity = '0.3';
                  }}
                />
                <div className="ws-item-meta">
                  <div className="ws-item-top">
                    <span className="ws-item-name">{item.title}</span>
                    <span className={`ws-status-pill ${status.className}`}>
                      {status.label}
                    </span>
                  </div>
                  {item.subtitle && (
                    <div className="ws-item-sub">{item.subtitle}</div>
                  )}
                  {item.filename && (
                    <div
                      className="ws-item-path"
                      title={item.path ? `${item.path}\nBook: ${item.bookId || ''}` : item.filename}
                    >
                      {item.filename}
                    </div>
                  )}
                  <div className="ws-item-snippet">
                    {item.snippet || (
                      <span className="opacity-40 italic">
                        {t('annotator.noOriginalOcr') || 'No text'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {canLoadMore && (
          <div ref={sentinelRef} className="ws-scroll-sentinel">
            {loadingMore && (
              <div className="ws-sentinel-loading">
                <span className="ws-load-more-spinner" />
                <span className="text-xs opacity-75">{loadingMoreText}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <SidebarPagination
        loadedCount={pagination.loadedCount}
        totalCount={pagination.totalCount}
        batchSize={pagination.batchSize}
        loadingMore={loadingMore || loading}
        canLoadMore={canLoadMore}
        autoPaused={pagination.autoPaused}
        onLoadMore={pagination.onLoadMore}
      />
    </aside>
  );
};

export default WorkspaceSidebar;
