import { useTranslation } from 'react-i18next';

/**
 * Modal dialog for reviewer to enter actionable revision notes and submit a revision request.
 */
export const RequestRevisionModal = ({
  isOpen = false,
  onClose,
  activeItem,
  revisionNotes = '',
  onNotesChange,
  isSubmitting = false,
  onSubmit,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <div className="rev-modal-backdrop" onClick={onClose}>
      <div className="rev-modal-content" onClick={(e) => e.stopPropagation()}>
        <h3 className="rev-modal-title">
          {t('reviewer.modalTitle', { id: activeItem?.id, defaultValue: `Request Revision for Image #${activeItem?.id}` })}
        </h3>
        <p className="rev-modal-subtitle">
          {t('reviewer.modalSubtitle', { name: activeItem?.annotatorName, defaultValue: `Provide actionable notes for ${activeItem?.annotatorName} detailing what corrections are needed before this transcription can be approved.` })}
        </p>

        <textarea
          className="rev-notes-textarea"
          placeholder={t('reviewer.modalNotesPlaceholder', "e.g. Line 3 missing subscript consonant 'coeng ka', or mistranscribed character...")}
          value={revisionNotes}
          onChange={(e) => onNotesChange(e.target.value)}
          autoFocus
        />

        <div className="rev-modal-actions">
          <button
            type="button"
            className="rev-btn-secondary"
            onClick={onClose}
          >
            {t('reviewer.btnCancel', 'Cancel')}
          </button>
          <button
            type="button"
            className="rev-btn-revision"
            onClick={onSubmit}
            disabled={isSubmitting || !revisionNotes.trim()}
          >
            {t('reviewer.btnSubmitRevision', 'Submit Revision Request')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RequestRevisionModal;
