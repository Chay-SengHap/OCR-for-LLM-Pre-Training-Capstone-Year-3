import { useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';

/**
 * Shared image viewport canvas with cursor-anchored pan/zoom
 * and floating toolbar. Used in both Annotator and Reviewer workspaces.
 */
export const DocumentImageViewer = ({
    containerRef,
    imageUrl,
    imageAlt = 'Document preview',
    fallbackContent = null,
    onImageError = undefined,
    fetchPriority = undefined,
    zoom = 100,
    pan = { x: 0, y: 0 },
    isDragging = false,
    onMouseDownPan = undefined,
    onDoubleClick = undefined,
    onZoomIn = undefined,
    onZoomOut = undefined,
    onResetZoom = undefined,
    hintBadge = null,
    labels = {},
    classes = {},
}) => {
    const {
        panel = 'viewer-img-panel',
        dragging = 'is-dragging',
        viewport = 'viewer-img-viewport',
        image = 'viewer-img',
        toolbar = 'viewer-zoom-toolbar',
        zoomBtn = 'zoom-btn',
        zoomLabelBtn = 'zoom-label-btn',
        zoomDivider = 'zoom-divider',
        fitBtn = 'zoom-btn fit-btn',
    } = classes;

    const [rotation, setRotation] = useState(0);
    const [prevImageUrl, setPrevImageUrl] = useState(imageUrl);

    if (imageUrl !== prevImageUrl) {
        setPrevImageUrl(imageUrl);
        if (rotation !== 0) {
            setRotation(0);
        }
    }

    const handleRotate90 = () => {
        setRotation((prev) => prev + 90);
    };

    const handleResetAll = () => {
        setRotation(0);
        onResetZoom?.();
    };

    const {
        zoomOutTitle = 'Zoom Out (- or Scroll Down)',
        zoomInTitle = 'Zoom In (+ or Scroll Up)',
        resetZoomTitle = 'Reset to 100% (0)',
        fitTitle = 'Fit',
        fitLabel = 'Fit',
    } = labels;

    return (
        <div
            className={`${panel} ${isDragging ? dragging : ''}`}
            ref={containerRef}
            onMouseDown={onMouseDownPan}
            onDoubleClick={onDoubleClick}
            onContextMenu={(e) => e.preventDefault()}
        >
            {hintBadge}

            <div
                className={viewport}
                style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`,
                    transformOrigin: 'center center',
                    transition: isDragging ? 'none' : 'transform 0.08s ease-out',
                }}
            >
                {imageUrl ? (
                    <img
                        src={imageUrl}
                        alt={imageAlt}
                        className={image}
                        style={rotation !== 0 ? { transform: `rotate(${rotation}deg)`, transition: 'transform 0.15s ease-out' } : { transition: 'transform 0.15s ease-out' }}
                        fetchPriority={fetchPriority}
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                        onContextMenu={(e) => e.preventDefault()}
                        onError={onImageError}
                    />
                ) : (
                    fallbackContent || (
                        <div className="p-8 text-center text-xs opacity-60">
                            No image available
                        </div>
                    )
                )}
            </div>

            {/* Floating Zoom Toolbar */}
            <div className={toolbar} onClick={(e) => e.stopPropagation()}>
                <button
                    type="button"
                    className={zoomBtn}
                    onClick={onZoomOut}
                    title={zoomOutTitle}
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>
                <button
                    type="button"
                    className={zoomLabelBtn}
                    onClick={onResetZoom}
                    title={resetZoomTitle}
                >
                    {zoom}%
                </button>
                <button
                    type="button"
                    className={zoomBtn}
                    onClick={onZoomIn}
                    title={zoomInTitle}
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>
                <span className={zoomDivider} />
                <button
                    type="button"
                    className={zoomBtn}
                    onClick={handleRotate90}
                    title={`Rotate 90° (${rotation % 360}°)`}
                    aria-label="Rotate image 90 degrees"
                >
                    <RotateCw size={13} />
                </button>
                <span className={zoomDivider} />
                <button
                    type="button"
                    className={fitBtn}
                    onClick={handleResetAll}
                    title={fitTitle}
                >
                    <RotateCcw size={13} />
                    <span>{fitLabel}</span>
                </button>
            </div>
        </div>
    );
};

export default DocumentImageViewer;
