import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, RotateCcw, X } from 'lucide-react';
import './ReplaceOriginalModal.css';

/**
 * Two-step verification modal before replacing the current editor text
 * with the original machine OCR text.
 *
 * Step 1: Review impact and preview current vs. original OCR text.
 * Step 2: Explicit acknowledgement checkbox + final Confirm & Replace action.
 */
export default function ReplaceOriginalModal({
  isOpen = false,
  onClose,
  onConfirm,
  currentText = '',
  originalText = '',
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setAcknowledged(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (step !== 2 || !acknowledged) return;
    onConfirm?.();
    onClose?.();
  };

  return (
    <div
      className="ws-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-orig-title"
      onClick={onClose}
    >
      <div className="ws-modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="ws-modal-head">
          <div className="ws-modal-head-title">
            <h3 id="replace-orig-title">
              {step === 1
                ? t('replaceOriginalModal.step1Title', 'Replace with Original OCR?')
                : t('replaceOriginalModal.step2Title', 'Final Verification Required')}
            </h3>
            <span className={`ws-modal-step-pill ${step === 2 ? 'step-2' : 'step-1'}`}>
              {t('replaceOriginalModal.stepIndicator', {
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
                  'replaceOriginalModal.step1Subtitle',
                  'This will overwrite all current text in the editor with the original machine OCR output.'
                )}
              </p>

              <div className="ws-modal-compare">
                <div className="ws-modal-preview-card">
                  <div className="ws-modal-preview-header">
                    <span>{t('replaceOriginalModal.currentTextLabel', 'Current Editor Text')}</span>
                    <span className="ws-modal-char-count">
                      {t('replaceOriginalModal.charCount', {
                        count: currentText.length,
                        defaultValue: `${currentText.length} chars`,
                      })}
                    </span>
                  </div>
                  <p className="ws-modal-preview-body">
                    {currentText || t('replaceOriginalModal.emptyText', '(Empty)')}
                  </p>
                </div>

                <div className="ws-modal-preview-card is-target">
                  <div className="ws-modal-preview-header">
                    <span>{t('replaceOriginalModal.originalTextLabel', 'Original Machine OCR')}</span>
                    <span className="ws-modal-char-count">
                      {t('replaceOriginalModal.charCount', {
                        count: originalText.length,
                        defaultValue: `${originalText.length} chars`,
                      })}
                    </span>
                  </div>
                  <p className="ws-modal-preview-body">
                    {originalText || t('replaceOriginalModal.emptyText', '(Empty)')}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="ws-modal-subtitle">
                {t(
                  'replaceOriginalModal.step2Subtitle',
                  'Please confirm that you really want to replace your current text with the original OCR text.'
                )}
              </p>

              <div className="ws-modal-warning-strip">
                {t(
                  'replaceOriginalModal.step2Warning',
                  'Your current edits in the editor will be replaced immediately. Make sure you do not need them before confirming.'
                )}
              </div>

              <label className="ws-modal-checkbox-row">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />
                <span>
                  {t(
                    'replaceOriginalModal.confirmCheckbox',
                    'I understand this will replace my current editor text with the original OCR text.'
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
                {t('replaceOriginalModal.btnCancel', 'Cancel')}
              </button>
              <button
                type="button"
                className="ws-modal-btn warning"
                onClick={() => {
                  setAcknowledged(false);
                  setStep(2);
                }}
              >
                {t('replaceOriginalModal.btnContinue', 'Continue to Confirm')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="ws-modal-btn secondary"
                onClick={() => {
                  setAcknowledged(false);
                  setStep(1);
                }}
              >
                <ArrowLeft size={13} />
                <span>{t('replaceOriginalModal.btnBack', 'Back')}</span>
              </button>
              <button
                type="button"
                className="ws-modal-btn secondary"
                onClick={onClose}
              >
                {t('replaceOriginalModal.btnCancel', 'Cancel')}
              </button>
              <button
                type="button"
                className="ws-modal-btn danger"
                disabled={!acknowledged}
                onClick={handleConfirm}
              >
                <RotateCcw size={13} />
                <span>{t('replaceOriginalModal.btnConfirmReplace', 'Confirm & Replace')}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
