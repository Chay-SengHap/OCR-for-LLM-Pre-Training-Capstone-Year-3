import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Users, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import StructuredEditor from '../../../components/StructuredEditor';
import ReplaceOriginalModal from '../../../components/workspace/ReplaceOriginalModal';
import OverwriteOriginalModal from '../../../components/workspace/OverwriteOriginalModal';

/**
 * Reviewer right-hand verification panel:
 * metadata header with annotator info, peer/admin reviewer badges,
 * feedback banner, original OCR reference box, StructuredEditor,
 * and review action footer (Prev/Next, Request Revision, Approve & Next).
 */
export const ReviewerVerifyPanel = ({
  width,
  activeItem,
  editedText = '',
  onEditedTextChange,
  showOriginal = false,
  onToggleOriginal,
  onOverwriteOriginal,
  fontSize = 15,
  onFontSizeChange,
  hasPrev = false,
  hasNext = false,
  loadingMore = false,
  onPrev,
  onNext,
  isSubmitting = false,
  onOpenRevisionModal,
  onApprove,
  getStatusBadge,
}) => {
  const { t } = useTranslation();
  const [isReplaceModalOpen, setIsReplaceModalOpen] = useState(false);
  const [isOverwriteModalOpen, setIsOverwriteModalOpen] = useState(false);
  const [isOverwritingOriginal, setIsOverwritingOriginal] = useState(false);

  useEffect(() => {
    setIsReplaceModalOpen(false);
    setIsOverwriteModalOpen(false);
  }, [activeItem?.id]);

  if (!activeItem) return null;

  const originalText = activeItem.originalContent || '';

  const handleRequestReplaceOriginal = () => {
    if (!originalText) return;
    if (editedText === originalText) {
      toast(t('reviewer.alreadyMatchesOriginal', 'Editor text already matches the original OCR text.'));
      return;
    }
    setIsReplaceModalOpen(true);
  };

  const handleConfirmReplaceOriginal = () => {
    onEditedTextChange?.(originalText);
    toast.success(t('reviewer.toastResetOcr', 'Replaced text with original OCR content.'));
  };

  const handleConfirmOverwriteOriginal = async (newOriginalText) => {
    if (!onOverwriteOriginal || isOverwritingOriginal) return;
    setIsOverwritingOriginal(true);
    try {
      await onOverwriteOriginal(newOriginalText);
      setIsOverwriteModalOpen(false);
    } finally {
      setIsOverwritingOriginal(false);
    }
  };

  const badge = getStatusBadge ? getStatusBadge(activeItem.status, t) : { label: activeItem.status, className: '' };

  return (
    <section className="reviewer-verify-panel" style={{ width: `${width}px` }}>
      <div className="reviewer-verify-header">
        <div className="rev-annotator-info">
          <span className="rev-annotator-name">
            {t('reviewer.annotatorLabel', { name: activeItem.annotatorName, defaultValue: `Annotator: ${activeItem.annotatorName}` })}
          </span>
          <span className={`rev-status-pill ${badge.className}`}>
            {badge.label}
          </span>
          {activeItem.peerReviewerName && (
            <span className="rev-peer-badge" title="Assigned Peer Reviewer">
              <Users size={11} />
              <span>Peer: {activeItem.peerReviewerName}</span>
            </span>
          )}
          {activeItem.reviewerName && (
            <span className="rev-reviewer-badge" title="Reviewed By">
              <CheckCircle2 size={11} />
              <span>By: {activeItem.reviewerName}</span>
            </span>
          )}
        </div>
      </div>

      {/* Feedback Banner if under revision */}
      {activeItem.status === 'NEEDS_REVISION' && activeItem.reviewNotes && (
        <div className="rev-notice-banner needs_revision">
          <strong>{t('reviewer.revisionFeedback', 'Revision Feedback:')}</strong> {activeItem.reviewNotes}
        </div>
      )}

      <div className="rev-text-cards">
        {/* Header with Title and Toggle Original button */}
        <div className="rev-editor-header-bar">
          <span className="rev-card-title">
            {t('reviewer.editorTitle', 'GROUND-TRUTH TEXT (KHMER)')}
          </span>
          <div className="rev-font-controls">
            <button
              type="button"
              className="rev-btn-toggle-original"
              onClick={onToggleOriginal}
              title={showOriginal ? t('reviewer.hideOriginal', 'Hide Original OCR') : t('reviewer.showOriginal', 'Show Original OCR')}
            >
              {showOriginal ? t('reviewer.hideOriginal', 'Hide Original OCR') : t('reviewer.showOriginal', 'Show Original OCR')}
            </button>
            <button
              type="button"
              className="rev-font-btn"
              onClick={() => onFontSizeChange((s) => Math.max(11, s - 1))}
              title={t('annotator.decreaseFont', 'Decrease font size')}
            >
              A-
            </button>
            <button
              type="button"
              className="rev-font-btn"
              onClick={() => onFontSizeChange((s) => Math.min(32, s + 1))}
              title={t('annotator.increaseFont', 'Increase font size')}
            >
              A+
            </button>
          </div>
        </div>

        {/* Collapsible Original OCR Reference Box */}
        {showOriginal && (
          <div className="rev-ocr-box">
            <div className="rev-ocr-box-header">
              <span className="rev-ocr-box-label">
                {t('reviewer.originalOcrBoxLabel', 'Original OCR Output (Machine Reference)')}
              </span>
              <div className="rev-ocr-box-actions">
                {onOverwriteOriginal && (
                  <button
                    type="button"
                    className="rev-btn-copy-original rev-btn-overwrite-original"
                    onClick={() => setIsOverwriteModalOpen(true)}
                    title={t('reviewer.overwriteOriginalTip', 'Edit & overwrite the stored original OCR text')}
                  >
                    {t('reviewer.overwriteOriginal', 'Overwrite Original')}
                  </button>
                )}
                <button
                  type="button"
                  className="rev-btn-copy-original"
                  onClick={handleRequestReplaceOriginal}
                  disabled={!originalText}
                  title={t('reviewer.resetToOriginal', 'Reset to Original')}
                >
                  {t('reviewer.resetToOriginal', 'Reset to Original')}
                </button>
              </div>
            </div>
            <p className="rev-ocr-box-content">
              {activeItem.originalContent || t('reviewer.originalEmpty', '(Original machine OCR text was empty)')}
            </p>
          </div>
        )}

        {/* Transcribed text editor that expands to fill panel */}
        <div className="rev-editor-wrap">
          <StructuredEditor
            value={editedText}
            onChange={onEditedTextChange}
            fontSize={fontSize}
            placeholder={t('reviewer.placeholderGroundTruth', 'Ground truth text...')}
          />
        </div>
      </div>

      {/* Action Footer */}
      <div className="reviewer-footer">
        <div className="rev-nav-group">
          <button
            type="button"
            className="rev-btn-secondary"
            onClick={onPrev}
            disabled={!hasPrev}
            title={t('reviewer.prevTip', 'Previous Image (←)')}
          >
            <ChevronLeft size={14} />
            <span>{t('reviewer.btnPrev', 'Prev')}</span>
          </button>
          <button
            type="button"
            className="rev-btn-secondary"
            onClick={onNext}
            disabled={!hasNext || loadingMore}
            title={t('reviewer.nextTip', 'Next Image (→)')}
          >
            <span>{loadingMore ? t('common.loading', 'Loading...') : t('reviewer.btnNext', 'Next')}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="rev-action-group">
          <button
            type="button"
            className="rev-btn-revision"
            onClick={onOpenRevisionModal}
            disabled={isSubmitting}
            title={t('reviewer.requestRevisionTip', 'Send back for corrections')}
          >
            <span>{t('reviewer.btnRequestRevision', 'Request Revision')}</span>
          </button>

          <button
            type="button"
            className="rev-btn-approve"
            onClick={onApprove}
            disabled={isSubmitting}
            title={t('reviewer.approveNextTip', 'Approve Ground Truth (Ctrl+Enter)')}
          >
            <span>{t('reviewer.btnApproveNext', 'Approve & Next')}</span>
          </button>
        </div>
      </div>
      <ReplaceOriginalModal
        isOpen={isReplaceModalOpen}
        onClose={() => setIsReplaceModalOpen(false)}
        onConfirm={handleConfirmReplaceOriginal}
        currentText={editedText}
        originalText={originalText}
      />
      <OverwriteOriginalModal
        isOpen={isOverwriteModalOpen}
        onClose={() => setIsOverwriteModalOpen(false)}
        onConfirm={handleConfirmOverwriteOriginal}
        originalText={originalText}
        editorText={editedText}
        imageId={activeItem?.id}
        isSaving={isOverwritingOriginal}
      />
    </section>
  );
};

export default ReviewerVerifyPanel;
