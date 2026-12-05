import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import StructuredEditor from '../../../components/StructuredEditor';
import ReplaceOriginalModal from '../../../components/workspace/ReplaceOriginalModal';
import OverwriteOriginalModal from '../../../components/workspace/OverwriteOriginalModal';

/**
 * Annotator right-hand transcription editor panel:
 * header with font size controls and toggle original,
 * optional in-editor revision strip and original OCR box,
 * StructuredEditor, and footer with save button and prev/next navigation.
 */
export const AnnotatorTextPanel = ({
    width,
    activeItem,
    transcription,
    onTranscriptionChange,
    originalText = '',
    showOriginal = false,
    onToggleOriginal,
    onResetToOriginal,
    onOverwriteOriginal,
    fontSize = 15,
    onFontSizeChange,
    editorRef,
    hasPrevItem = false,
    hasNextItem = false,
    loadingMore = false,
    onPrev,
    onNext,
    isSaving = false,
    saveMessage = '',
    onSave,
}) => {
    const { t } = useTranslation();
    const [isReplaceModalOpen, setIsReplaceModalOpen] = useState(false);
    const [isOverwriteModalOpen, setIsOverwriteModalOpen] = useState(false);
    const [isOverwritingOriginal, setIsOverwritingOriginal] = useState(false);

    useEffect(() => {
        setIsReplaceModalOpen(false);
        setIsOverwriteModalOpen(false);
    }, [activeItem?.id]);

    const handleRequestReplaceOriginal = () => {
        if (!originalText) return;
        if (transcription === originalText) {
            toast(t('annotator.alreadyMatchesOriginal', 'Editor text already matches the original OCR text.'));
            return;
        }
        setIsReplaceModalOpen(true);
    };

    const handleConfirmReplaceOriginal = () => {
        if (onResetToOriginal) {
            onResetToOriginal();
        } else {
            onTranscriptionChange(originalText);
            toast.success(t('annotator.toastResetOcr'));
        }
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

    return (
        <div className="viewer-text-panel" style={{ width: `${width}px` }}>
            <div className="text-panel-header">
                <span className="text-panel-title">{t('annotator.editorTitle')}</span>
                <div className="font-controls">
                    <button
                        type="button"
                        className="btn-toggle-original"
                        onClick={onToggleOriginal}
                        title={showOriginal ? t('annotator.hideOriginal') : t('annotator.showOriginal')}
                    >
                        {showOriginal ? t('annotator.hideOriginal') : t('annotator.showOriginal')}
                    </button>
                    <button
                        type="button"
                        className="font-btn"
                        onClick={() => onFontSizeChange((s) => Math.max(11, s - 1))}
                        title={t('annotator.decreaseFont')}
                    >
                        A-
                    </button>
                    <button
                        type="button"
                        className="font-btn"
                        onClick={() => onFontSizeChange((s) => Math.min(32, s + 1))}
                        title={t('annotator.increaseFont')}
                    >
                        A+
                    </button>
                </div>
            </div>

            {/* In-Editor Revision Feedback Strip */}
            {activeItem?.status === 'NEEDS_REVISION' && activeItem?.reviewNotes && (
                <div className="annotator-revision-strip" role="status">
                    <div className="annotator-revision-strip-meta">
                        <span className="annotator-revision-pill">{t('annotator.revisionNotice', 'Needs revision')}</span>
                        {activeItem.reviewerName && (
                            <span className="annotator-revision-author">by {activeItem.reviewerName}</span>
                        )}
                    </div>
                    <p className="annotator-revision-strip-content">{activeItem.reviewNotes}</p>
                </div>
            )}

            {/* Optional Original OCR reference box */}
            {showOriginal && (
                <div className="original-ocr-box">
                    <div className="original-ocr-label">
                        <span>{t('annotator.originalOcrContent')}</span>
                        <div className="original-ocr-actions">
                            {onOverwriteOriginal && (
                                <button
                                    type="button"
                                    className="btn-copy-original btn-overwrite-original"
                                    onClick={() => setIsOverwriteModalOpen(true)}
                                    title={t('annotator.overwriteOriginalTip', 'Edit & overwrite the stored original OCR text')}
                                >
                                    {t('annotator.overwriteOriginal', 'Overwrite Original')}
                                </button>
                            )}
                            <button
                                type="button"
                                className="btn-copy-original"
                                onClick={handleRequestReplaceOriginal}
                                disabled={!originalText}
                                title={t('annotator.resetToOriginal')}
                            >
                                {t('annotator.resetToOriginal')}
                            </button>
                        </div>
                    </div>
                    <p>{originalText || t('annotator.noOriginalOcr')}</p>
                </div>
            )}

            <StructuredEditor
                value={transcription}
                onChange={onTranscriptionChange}
                fontSize={fontSize}
                placeholder={t('annotator.editorPlaceholder')}
                editorRef={editorRef}
            />

            <div className="text-panel-footer">
                <div className="annotator-nav-group">
                    <button
                        type="button"
                        className="annotator-btn-nav"
                        disabled={!hasPrevItem}
                        onClick={onPrev}
                        title={`${t('annotator.btnPrev')} (←)`}
                    >
                        <ChevronLeft size={14} />
                        <span>{t('annotator.btnPrev')}</span>
                    </button>
                    <button
                        type="button"
                        className="annotator-btn-nav"
                        disabled={!hasNextItem || loadingMore}
                        onClick={onNext}
                        title={`${t('annotator.btnNext')} (→)`}
                    >
                        <span>{loadingMore ? t('common.loading') : t('annotator.btnNext')}</span>
                        <ChevronRight size={14} />
                    </button>
                </div>

                <div className="save-action-group">
                    {saveMessage && (
                        <span className="save-status-msg">{saveMessage}</span>
                    )}
                    <button
                        type="button"
                        className="save-btn"
                        disabled={isSaving}
                        onClick={onSave}
                        title={`${t('annotator.btnSave')} (Ctrl+S)`}
                    >
                        {isSaving ? t('annotator.btnSaving') : t('annotator.btnSave')}
                    </button>
                </div>
            </div>
            <ReplaceOriginalModal
                isOpen={isReplaceModalOpen}
                onClose={() => setIsReplaceModalOpen(false)}
                onConfirm={handleConfirmReplaceOriginal}
                currentText={transcription}
                originalText={originalText}
            />
            <OverwriteOriginalModal
                isOpen={isOverwriteModalOpen}
                onClose={() => setIsOverwriteModalOpen(false)}
                onConfirm={handleConfirmOverwriteOriginal}
                originalText={originalText}
                editorText={transcription}
                imageId={activeItem?.id}
                isSaving={isOverwritingOriginal}
            />
        </div>
    );
};

export default AnnotatorTextPanel;
