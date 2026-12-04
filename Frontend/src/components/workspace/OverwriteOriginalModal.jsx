import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, FileEdit, Loader2, X } from 'lucide-react';
import './OverwriteOriginalModal.css';

/**
 * Two-step verification modal for overwriting the stored Original OCR text
 * in the database (e.g. when a dataset image was paired with the wrong page's OCR text).
 *
 * Step 1: Edit/paste the replacement original OCR text (or fill from current editor text).
 * Step 2: Review old vs. new original OCR text, check acknowledgement, and confirm overwrite.
 */
export default function OverwriteOriginalModal({
  isOpen = false,
  onClose,
  onConfirm,
  originalText = '',
  editorText = '',
  imageId,
  isSaving = false,
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [draftOriginal, setDraftOriginal] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setDraftOriginal(originalText);
      setAcknowledged(false);
    }
  }, [isOpen, originalText]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSaving) {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const hasChanges = draftOriginal !== originalText;

  const handleConfirm = async () => {
    if (step !== 2 || !acknowledged || isSaving || !hasChanges) return;
    await onConfirm?.(draftOriginal);
  };

  return (
    <div
      className="ws-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="overwrite-orig-title"
      onClick={() => !isSaving && onClose?.()}
    >
      <div className="ws-modal-dialog is-wide" onClick={(e) => e.stopPropagation()}>
        <div className="ws-modal-head">
          <div className="ws-modal-head-title">
            <h3 id="overwrite-orig-title">
              {step === 1
                ? t('overwriteOriginalModal.step1Title', {
                    id: imageId,
                    defaultValue: `Edit Original OCR Data (Image #${imageId ?? ''})`,
                  })
                : t('overwriteOriginalModal.step2Title', 'Confirm Overwrite Original Data')}
            </h3>
            <span className={`ws-modal-step-pill ${step === 2 ? 'step-2' : 'step-1'}`}>
              {t('overwriteOriginalModal.stepIndicator', {
                step,
                total: 2,
                defaultValue: `Step ${step} of 2`,
              })}
            </span>
          </div>
          <button
            type="button"
            className="ws-modal-close"
            onClick={onClose}
            disabled={isSaving}
            aria-label={t('common.close', 'Close')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="ws-modal-body">
          {step === 1 ? (
            <>
              <p className="ws-modal-subtitle">
                {t(
                  'overwriteOriginalModal.step1Subtitle',
                  'Enter the correct original OCR text to store in the database for this image.'
                )}
              </p>

              <div className="ws-overwrite-editor-group">
                <div className="ws-overwrite-editor-bar">
                  <span className="ws-overwrite-editor-label">
                    {t('overwriteOriginalModal.newOriginalLabel', 'New Original OCR Text')}
                  </span>
                  <div className="ws-overwrite-editor-tools">
                    {editorText && editorText !== draftOriginal && (
                      <button
                        type="button"
                        className="ws-overwrite-quick-btn"
                        onClick={() => setDraftOriginal(editorText)}
                      >
                        {t('overwriteOriginalModal.useEditorText', 'Use Current Editor Text')}
                      </button>
                    )}
                    <span className="ws-modal-char-count">
                      {t('overwriteOriginalModal.charCount', {
                        count: draftOriginal.length,
                        defaultValue: `${draftOriginal.length} chars`,
                      })}
                    </span>
                  </div>
                </div>

                <textarea
                  className="ws-overwrite-textarea"
                  value={draftOriginal}
                  onChange={(e) => setDraftOriginal(e.target.value)}
                  placeholder={t(
                    'overwriteOriginalModal.textareaPlaceholder',
                    'Paste or type the replacement original OCR text...'
                  )}
                  rows={6}
                  autoFocus
                />
              </div>
            </>
          ) : (
            <>
              <p className="ws-modal-subtitle">
                {t(
                  'overwriteOriginalModal.step2Subtitle',
                  'Please verify that you really want to permanently overwrite the stored original OCR text.'
                )}
              </p>

              <div className="ws-modal-compare">
                <div className="ws-modal-preview-card">
                  <div className="ws-modal-preview-header">
                    <span>{t('overwriteOriginalModal.previousOriginalLabel', 'Current Stored Original')}</span>
                    <span className="ws-modal-char-count">
                      {t('overwriteOriginalModal.charCount', {
                        count: originalText.length,
                        defaultValue: `${originalText.length} chars`,
                      })}
                    </span>
                  </div>
                  <p className="ws-modal-preview-body">
                    {originalText || t('overwriteOriginalModal.emptyText', '(Empty)')}
                  </p>
                </div>

                <div className="ws-modal-preview-card is-target">
                  <div className="ws-modal-preview-header">
                    <span>{t('overwriteOriginalModal.newOriginalLabel', 'New Original OCR Text')}</span>
                    <span className="ws-modal-char-count">
                      {t('overwriteOriginalModal.charCount', {
                        count: draftOriginal.length,
                        defaultValue: `${draftOriginal.length} chars`,
                      })}
                    </span>
                  </div>
                  <p className="ws-modal-preview-body">
                    {draftOriginal || t('overwriteOriginalModal.emptyText', '(Empty)')}
                  </p>
                </div>
              </div>

              <div className="ws-modal-warning-strip">
                {t(
                  'overwriteOriginalModal.step2Warning',
                  'This overwrites the source OCR text in the database for this image and cannot be undone automatically.'
                )}
              </div>

              <label className="ws-modal-checkbox-row">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  disabled={isSaving}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />
                <span>
                  {t(
                    'overwriteOriginalModal.confirmCheckbox',
                    'I understand and want to permanently overwrite the original OCR data in the database.'
                  )}
                </span>
              </label>
            </>
          )}
        </div>

        <div className="ws-modal-footer">
          {step === 1 ? (
            <>
              <button
                type="button"
                className="ws-modal-btn secondary"
                onClick={onClose}
              >
                {t('overwriteOriginalModal.btnCancel', 'Cancel')}
              </button>
              <button
                type="button"
                className="ws-modal-btn warning"
                disabled={!hasChanges}
                onClick={() => {
                  setAcknowledged(false);
                  setStep(2);
                }}
              >
                {t('overwriteOriginalModal.btnContinue', 'Continue to Verify')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="ws-modal-btn secondary"
                disabled={isSaving}
                onClick={() => {
                  setAcknowledged(false);
                  setStep(1);
                }}
              >
                <ArrowLeft size={13} />
                <span>{t('overwriteOriginalModal.btnBack', 'Back')}</span>
              </button>
              <button
                type="button"
                className="ws-modal-btn secondary"
                disabled={isSaving}
                onClick={onClose}
              >
                {t('overwriteOriginalModal.btnCancel', 'Cancel')}
              </button>
              <button
                type="button"
                className="ws-modal-btn danger"
                disabled={!acknowledged || isSaving || !hasChanges}
                onClick={handleConfirm}
              >
                {isSaving ? <Loader2 size={13} className="animate-spin" /> : <FileEdit size={13} />}
                <span>
                  {isSaving
                    ? t('overwriteOriginalModal.btnSaving', 'Overwriting...')
                    : t('overwriteOriginalModal.btnConfirmOverwrite', 'Confirm & Overwrite')}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
