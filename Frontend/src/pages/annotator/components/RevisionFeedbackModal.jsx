import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

/**
 * Modal dialog showing revision requests sent back by reviewers for this annotator.
 */
export const RevisionFeedbackModal = ({
    isOpen = false,
    onClose,
    revisionMessages = [],
    onJumpToRevision,
}) => {
    const { t } = useTranslation();

    if (!isOpen) return null;

    return (
        <div className="annotator-rev-overlay" onClick={onClose}>
            <div className="annotator-rev-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
                <div className="annotator-rev-dialog-head">
                    <div className="annotator-rev-dialog-title">
                        <h3>{t('annotator.reviewMessages', 'Revision requests')}</h3>
                        {revisionMessages.length > 0 && (
                            <span className="annotator-rev-count">{revisionMessages.length}</span>
                        )}
                    </div>
                    <button
                        type="button"
                        className="annotator-rev-close"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="annotator-rev-dialog-body">
                    {revisionMessages.length === 0 ? (
                        <div className="annotator-rev-empty-state">
                            <p>{t('annotator.noRevisions', 'No revisions requested. All annotations are up to date.')}</p>
                        </div>
                    ) : (
                        <div className="annotator-rev-items">
                            {revisionMessages.map((msg) => (
                                <div key={msg.id || msg.imageId} className="annotator-rev-row">
                                    <div className="annotator-rev-row-header">
                                        <div className="annotator-rev-row-title">
                                            <span className="annotator-rev-index">Image #{msg.imageId}</span>
                                            {msg.reviewerName && (
                                                <span className="annotator-rev-by">by {msg.reviewerName}</span>
                                            )}
                                        </div>
                                        {msg.reviewedAt && (
                                            <time className="annotator-rev-date">
                                                {new Date(msg.reviewedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </time>
                                        )}
                                    </div>

                                    {msg.reviewNotes && (
                                        <p className="annotator-rev-note">{msg.reviewNotes}</p>
                                    )}

                                    <div className="annotator-rev-row-action">
                                        <button
                                            type="button"
                                            className="annotator-rev-open-btn"
                                            onClick={() => onJumpToRevision(msg.imageId)}
                                        >
                                            {t('annotator.fixImage', { id: msg.imageId, defaultValue: 'Open image' })}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RevisionFeedbackModal;
