import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import './SidebarPagination.css';

/**
 * Reusable Sidebar Pagination & Cumulative "Load More" Component
 * Used across Annotator and Reviewer workspaces to load images in batches (e.g. 10 at a time)
 */
export default function SidebarPagination({
  loadedCount = 0,
  totalCount = 0,
  batchSize = 10,
  loadingMore = false,
  canLoadMore = false,
  autoPaused = false,
  onLoadMore,
}) {
  const { t } = useTranslation();

  return (
    <div className="sidebar-pagination">
      <div className="sidebar-count-info">
        <span>
          {t('annotator.loadedProgress', {
            current: loadedCount,
            total: totalCount,
            defaultValue: `Loaded ${loadedCount} of ${totalCount}`,
          })}
        </span>
        <span className="text-xs opacity-60">
          {t('annotator.perBatch', { count: batchSize, defaultValue: `${batchSize} / batch` })}
        </span>
      </div>

      {autoPaused && canLoadMore && (
        <div className="sidebar-auto-paused-notice">
          {t('annotator.autoPausedNotice', 'Auto-scroll paused. Click below to continue loading.')}
        </div>
      )}

      {canLoadMore ? (
        <button
          type="button"
          className="btn-load-more"
          onClick={onLoadMore}
          disabled={loadingMore}
        >
          {loadingMore ? (
            <>
              <span className="load-more-spinner" />
              <span>{t('annotator.loadingMore', 'Loading more images…')}</span>
            </>
          ) : (
            <>
              <ChevronDown size={14} />
              <span>
                {t('annotator.loadNextBatch', {
                  count: batchSize,
                  defaultValue: `Load Next ${batchSize} Images`,
                })}
              </span>
            </>
          )}
        </button>
      ) : (
        loadedCount > 0 && (
          <div className="sidebar-all-loaded">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>{t('annotator.allLoaded', 'All assigned images loaded')}</span>
          </div>
        )
      )}
    </div>
  );
}
