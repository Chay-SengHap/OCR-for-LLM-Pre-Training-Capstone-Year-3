import { useTranslation } from 'react-i18next';
import { Search, Shield, X } from 'lucide-react';

/**
 * Modal dialog for quick-switching between annotators while inside the review workspace.
 */
export const AnnotatorPickerModal = ({
  isOpen = false,
  onClose,
  selectedAnnotatorId = '',
  annotatorSearch = '',
  onSearchChange,
  isLoadingAnnotators = false,
  filteredAnnotators = [],
  onSelectAnnotator,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <div
      className="rev-modal-backdrop"
      onClick={() => {
        if (selectedAnnotatorId && onClose) onClose();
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
              onClick={onClose}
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
            onChange={(e) => onSearchChange(e.target.value)}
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
                  onClick={() => onSelectAnnotator(ann.id)}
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
  );
};

export default AnnotatorPickerModal;
