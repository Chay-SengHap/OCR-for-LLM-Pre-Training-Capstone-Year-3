import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { NodeViewWrapper } from '@tiptap/react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const POPOVER_WIDTH = 440;
const POPOVER_ESTIMATED_HEIGHT = 260;

const MULTILINE_ENV_REGEX = /\\begin\{(aligned|align\*?|gathered|gather\*?|cases|matrix|pmatrix|bmatrix|vmatrix|array)\}(?:\{[^}]*\})?/;
const ENV_WRAP_REGEX = /^(\\begin\{(aligned|align\*?|gathered|gather\*?|cases|matrix|pmatrix|bmatrix|vmatrix|array)\}(?:\{[^}]*\})?)([\s\S]*)(\\end\{\2\})$/;

let mathliveLoadPromise = null;
function ensureMathLiveLoaded() {
    if (!mathliveLoadPromise) {
        mathliveLoadPromise = Promise.all([
            import('mathlive'),
            import('mathlive/fonts.css'),
        ]);
    }
    return mathliveLoadPromise;
}

function stripPlaceholders(latex) {
    return String(latex ?? '')
        .replace(/\\placeholder\{[^}]*\}/g, '')
        .replace(/\\placeholder/g, '');
}

function isEmptyMathRow(row) {
    return stripPlaceholders(row).replace(/&/g, '').trim().length === 0;
}

function hasEmptyMultilineRow(latex) {
    const match = String(latex ?? '').trim().match(ENV_WRAP_REGEX);
    if (!match) return false;
    const rows = match[3].split(/\\\\/g);
    return rows.length > 1 && rows.some(isEmptyMathRow);
}

function unwrapSingleRowAligned(latex) {
    const trimmed = String(latex ?? '').trim();
    const match = trimmed.match(
        /^\\begin\{(aligned|gathered|array)\}(?:\{[^}]*\})?([\s\S]*)\\end\{\1\}$/
    );
    if (!match) return trimmed;
    const body = match[2].trim();
    if (/\\\\/.test(body)) return trimmed;
    return body.replace(/^&\s*/, '').trim();
}

function removeLastRowFallback(latex) {
    const trimmed = String(latex ?? '').trim();
    const match = trimmed.match(ENV_WRAP_REGEX);
    if (!match) return trimmed;

    const [, beginTag, envName, body, endTag] = match;
    const rows = body.split(/\\\\/g);
    if (rows.length <= 1) {
        return envName === 'aligned' || envName === 'gathered' || envName === 'array'
            ? unwrapSingleRowAligned(trimmed)
            : trimmed;
    }

    const kept = rows
        .slice(0, -1)
        .map((r) => r.trim())
        .filter((r) => !isEmptyMathRow(r));

    if (kept.length === 0) return '';
    if (
        kept.length === 1 &&
        (envName === 'aligned' || envName === 'gathered' || envName === 'array')
    ) {
        return kept[0].replace(/^&\s*/, '').trim();
    }
    return `${beginTag}${kept.join(' \\\\ ')}${endTag}`;
}

function sanitizeLatexForSave(latex) {
    const cleaned = stripPlaceholders(latex).trim();
    const match = cleaned.match(ENV_WRAP_REGEX);
    if (!match) return cleaned;

    const [, beginTag, envName, body, endTag] = match;
    const nonEmptyRows = body
        .split(/\\\\/g)
        .map((r) => r.trim())
        .filter((r) => !isEmptyMathRow(r));

    if (nonEmptyRows.length === 0) return '';
    if (
        nonEmptyRows.length === 1 &&
        (envName === 'aligned' || envName === 'gathered' || envName === 'array')
    ) {
        return nonEmptyRows[0].replace(/^&\s*/, '').trim();
    }
    return `${beginTag}${nonEmptyRows.join(' \\\\ ')}${endTag}`;
}

function getCleanFieldLatex(mf) {
    if (!mf) return '';
    const raw =
        typeof mf.getValue === 'function'
            ? mf.getValue('latex-without-placeholders')
            : mf.value;
    return stripPlaceholders(raw).trim();
}

/**
 * Renders an inline or display LaTeX equation at rest using lightweight KaTeX,
 * and opens a floating MathLive visual equation editor popover on click (lazy-loaded)
 * so annotators have full LaTeX + virtual keyboard capabilities—even inside tables.
 */
const MathNodeView = ({ node, updateAttributes, deleteNode, selected, editor }) => {
    const {
        latex = '',
        delimOpen = '\\(',
        delimClose = '\\)',
        autoOpen = false,
    } = node.attrs;

    const isDisplay = delimOpen === '\\[' || delimOpen === '$$';
    const isEditable = Boolean(editor?.isEditable);

    const [isOpen, setIsOpen] = useState(() => Boolean(autoOpen && editor?.isEditable));
    const [mathliveReady, setMathliveReady] = useState(
        () => typeof window !== 'undefined' && Boolean(window.customElements?.get('math-field'))
    );
    const [popoverPos, setPopoverPos] = useState({ top: 80, left: 80 });
    const [draftLatex, setDraftLatex] = useState(latex);
    const [draftOpen, setDraftOpen] = useState(delimOpen);
    const [draftClose, setDraftClose] = useState(delimClose);
    const [showRaw, setShowRaw] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const chipRef = useRef(null);
    const popoverRef = useRef(null);
    const mfRef = useRef(null);
    const initialLatexRef = useRef(stripPlaceholders(latex).trim());
    const deleteCurrentLineRef = useRef(null);
    const isNewlyInsertedRef = useRef(Boolean(autoOpen));
    const hasManuallyMovedRef = useRef(false);
    const dragOffsetRef = useRef({ x: 0, y: 0 });

    const renderedHtml = useMemo(() => {
        const cleaned = stripPlaceholders(latex).trim();
        try {
            return katex.renderToString(cleaned || '\\square', {
                throwOnError: false,
                displayMode: isDisplay,
                trust: false,
                maxExpand: 1000,
            });
        } catch {
            return cleaned || '\\square';
        }
    }, [latex, isDisplay]);

    const isInlineMode = draftOpen === '\\(' || draftOpen === '$';

    const rawLatexError = useMemo(() => {
        if (!showRaw || !draftLatex.trim()) return null;
        try {
            katex.renderToString(draftLatex, {
                throwOnError: true,
                displayMode: !isInlineMode,
                trust: false,
                maxExpand: 1000,
            });
            return null;
        } catch (err) {
            return (err?.message || 'Invalid LaTeX syntax').replace(
                /^KaTeX parse error:\s*/i,
                ''
            );
        }
    }, [showRaw, draftLatex, isInlineMode]);

    const repositionPopover = useCallback(() => {
        if (!chipRef.current) return;
        const popWidth = popoverRef.current?.offsetWidth || POPOVER_WIDTH;
        const popHeight = popoverRef.current?.offsetHeight || POPOVER_ESTIMATED_HEIGHT;
        const kbd = typeof window !== 'undefined' ? window.mathVirtualKeyboard : null;
        const kbdHeight = kbd?.visible ? kbd.boundingRect?.height || 0 : 0;
        const availableHeight = Math.max(200, window.innerHeight - kbdHeight);

        const maxLeft = Math.max(12, window.innerWidth - popWidth - 12);
        const maxTop = Math.max(12, availableHeight - popHeight - 12);

        if (hasManuallyMovedRef.current) {
            setPopoverPos((prev) => ({
                top: Math.max(12, Math.min(prev.top, maxTop)),
                left: Math.max(12, Math.min(prev.left, maxLeft)),
            }));
            return;
        }

        const rect = chipRef.current.getBoundingClientRect();
        const left = Math.max(12, Math.min(rect.left, maxLeft));
        const fitsBelow = rect.bottom + 8 + popHeight <= availableHeight - 12;
        const preferredTop = fitsBelow ? rect.bottom + 8 : rect.top - popHeight - 8;
        const top = Math.max(12, Math.min(preferredTop, maxTop));

        setPopoverPos({ top, left });
    }, []);

    // Clear transient autoOpen flag after initial mount and position popover near chip
    useEffect(() => {
        if (!isNewlyInsertedRef.current || !isEditable) return undefined;
        updateAttributes({ autoOpen: false });
        const rafId = requestAnimationFrame(() => {
            repositionPopover();
        });
        return () => cancelAnimationFrame(rafId);
    }, [isEditable, updateAttributes, repositionPopover]);

    // Lazy-load MathLive on first popover open
    useEffect(() => {
        if (!isOpen || mathliveReady) return undefined;
        let cancelled = false;
        ensureMathLiveLoaded().then(() => {
            if (!cancelled) {
                setMathliveReady(true);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [isOpen, mathliveReady]);

    const hideVirtualKeyboard = useCallback(() => {
        if (typeof window !== 'undefined' && window.mathVirtualKeyboard) {
            window.mathVirtualKeyboard.hide();
        }
    }, []);

    const handleCancel = useCallback(() => {
        hasManuallyMovedRef.current = false;
        setIsDragging(false);
        hideVirtualKeyboard();
        setIsOpen(false);
        if (isNewlyInsertedRef.current && !stripPlaceholders(latex).trim()) {
            deleteNode();
        }
    }, [hideVirtualKeyboard, latex, deleteNode]);

    const handleApply = useCallback(() => {
        const rawValue = mfRef.current ? getCleanFieldLatex(mfRef.current) : draftLatex;
        const cleaned = sanitizeLatexForSave(rawValue);
        hasManuallyMovedRef.current = false;
        setIsDragging(false);
        hideVirtualKeyboard();
        setIsOpen(false);
        if (!cleaned) {
            deleteNode();
            return;
        }
        isNewlyInsertedRef.current = false;
        updateAttributes({
            latex: cleaned,
            delimOpen: draftOpen,
            delimClose: draftClose,
        });
    }, [draftLatex, draftOpen, draftClose, updateAttributes, hideVirtualKeyboard, deleteNode]);

    const handleDelete = useCallback(() => {
        hasManuallyMovedRef.current = false;
        setIsDragging(false);
        hideVirtualKeyboard();
        setIsOpen(false);
        deleteNode();
    }, [deleteNode, hideVirtualKeyboard]);

    const handleAddNewLine = useCallback(() => {
        const mf = mfRef.current;
        const current = (mf ? getCleanFieldLatex(mf) : draftLatex).trim();

        if (MULTILINE_ENV_REGEX.test(current)) {
            const added = mf?.executeCommand?.('addRowAfter');
            if (added && mf) {
                setDraftLatex(getCleanFieldLatex(mf));
            } else {
                const rowPrefix = current.includes('&')
                    ? ' \\\\ &\\placeholder{}'
                    : ' \\\\ \\placeholder{}';
                const updated = current.replace(
                    /\\end\{(aligned|align\*?|gathered|gather\*?|cases|matrix|pmatrix|bmatrix|vmatrix|array)\}\s*$/,
                    `${rowPrefix}\\end{$1}`
                );
                if (mf) {
                    mf.value = updated;
                    mf.focus?.();
                    mf.executeCommand?.('moveToMathfieldStart');
                    mf.executeCommand?.('moveToNextPlaceholder');
                    setDraftLatex(getCleanFieldLatex(mf));
                } else {
                    setDraftLatex(stripPlaceholders(updated));
                }
            }
        } else {
            const cleanCurrent = stripPlaceholders(current);
            const updated = cleanCurrent.includes('&')
                ? `\\begin{aligned}${cleanCurrent} \\\\ &\\placeholder{}\\end{aligned}`
                : `\\begin{array}{l}${cleanCurrent} \\\\ \\placeholder{}\\end{array}`;
            if (mf) {
                mf.value = updated;
                mf.focus?.();
                mf.executeCommand?.('moveToMathfieldStart');
                mf.executeCommand?.('moveToNextPlaceholder');
                setDraftLatex(getCleanFieldLatex(mf));
            } else {
                setDraftLatex(stripPlaceholders(updated));
            }
        }

        mf?.focus?.();
        requestAnimationFrame(() => repositionPopover());
    }, [draftLatex, repositionPopover]);

    const handleDeleteLine = useCallback(() => {
        const mf = mfRef.current;
        const current = (mf ? mf.value : draftLatex).trim();
        if (!MULTILINE_ENV_REGEX.test(current)) return;

        const before = mf ? mf.value : current;
        mf?.executeCommand?.('removeRow');

        let nextVal =
            mf && mf.value !== before
                ? mf.value
                : removeLastRowFallback(current);

        nextVal = unwrapSingleRowAligned(stripPlaceholders(nextVal).trim());
        if (mf && mf.value !== nextVal) {
            mf.value = nextVal;
        }
        setDraftLatex(mf ? getCleanFieldLatex(mf) : nextVal);
        mf?.focus?.();
        requestAnimationFrame(() => repositionPopover());
    }, [draftLatex, repositionPopover]);

    useEffect(() => {
        deleteCurrentLineRef.current = handleDeleteLine;
    }, [handleDeleteLine]);

    const handleOpen = (e) => {
        if (!isEditable) return;
        e.preventDefault();
        e.stopPropagation();

        hasManuallyMovedRef.current = false;
        setIsDragging(false);
        const startLatex = stripPlaceholders(latex || '').trim();
        initialLatexRef.current = startLatex;
        setDraftLatex(startLatex);
        setDraftOpen(delimOpen || '\\(');
        setDraftClose(delimClose || '\\)');
        setShowRaw(false);
        setIsOpen(true);
        requestAnimationFrame(() => repositionPopover());
    };

    // Initialize the <math-field> custom element once open and MathLive is loaded
    useEffect(() => {
        if (!isOpen || !mathliveReady) return undefined;

        const mf = mfRef.current;
        if (!mf) return undefined;

        mf.mathVirtualKeyboardPolicy = 'manual';
        mf.mathModeSpace = '\\:';
        mf.value = initialLatexRef.current;

        const handleInput = () => {
            setDraftLatex(getCleanFieldLatex(mf));
        };

        // Allow Backspace on an empty/stuck row inside a multiline env to remove that row
        const handleFieldKeyDown = (e) => {
            if (
                e.key === 'Backspace' &&
                !e.ctrlKey &&
                !e.metaKey &&
                !e.altKey &&
                !e.shiftKey
            ) {
                const before = mf.value;
                if (MULTILINE_ENV_REGEX.test(before) && hasEmptyMultilineRow(before)) {
                    setTimeout(() => {
                        if (mfRef.current && mfRef.current.value === before) {
                            deleteCurrentLineRef.current?.();
                        }
                    }, 0);
                }
            }
        };

        mf.addEventListener('input', handleInput);
        mf.addEventListener('keydown', handleFieldKeyDown);

        const rafId = requestAnimationFrame(() => {
            repositionPopover();
            mf.focus?.();
        });

        return () => {
            cancelAnimationFrame(rafId);
            mf.removeEventListener('input', handleInput);
            mf.removeEventListener('keydown', handleFieldKeyDown);
            hideVirtualKeyboard();
        };
    }, [isOpen, mathliveReady, hideVirtualKeyboard, repositionPopover]);

    // Reposition popover when viewport resizes or MathLive virtual keyboard toggles
    useEffect(() => {
        if (!isOpen) return undefined;

        const kbd = typeof window !== 'undefined' ? window.mathVirtualKeyboard : null;
        const handleReposition = () => repositionPopover();

        window.addEventListener('resize', handleReposition);
        kbd?.addEventListener?.('geometrychange', handleReposition);

        return () => {
            window.removeEventListener('resize', handleReposition);
            kbd?.removeEventListener?.('geometrychange', handleReposition);
        };
    }, [isOpen, mathliveReady, repositionPopover]);

    // Dismiss popover on outside click while ignoring MathLive virtual keyboard interactions
    useEffect(() => {
        if (!isOpen) return undefined;

        const handleDocMouseDown = (e) => {
            const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
            const target = e.target;

            if (popoverRef.current?.contains(target) || chipRef.current?.contains(target)) {
                return;
            }

            const clickedMathVirtualKeyboard =
                Boolean(target?.closest?.('.ML__keyboard')) ||
                path.some(
                    (el) =>
                        el?.classList?.contains?.('ML__keyboard') ||
                        el?.tagName === 'MATH-VIRTUAL-KEYBOARD' ||
                        el?.tagName === 'MATH-FIELD'
                );

            if (clickedMathVirtualKeyboard) {
                return;
            }

            handleCancel();
        };

        document.addEventListener('mousedown', handleDocMouseDown);
        return () => document.removeEventListener('mousedown', handleDocMouseDown);
    }, [isOpen, handleCancel]);

    // Handle header drag-to-move within viewport bounds
    useEffect(() => {
        if (!isDragging) return undefined;

        const handleMouseMove = (e) => {
            const popWidth = popoverRef.current?.offsetWidth || POPOVER_WIDTH;
            const popHeight = popoverRef.current?.offsetHeight || POPOVER_ESTIMATED_HEIGHT;
            const maxLeft = Math.max(12, window.innerWidth - popWidth - 12);
            const maxTop = Math.max(12, window.innerHeight - popHeight - 12);
            const nextLeft = Math.max(12, Math.min(e.clientX - dragOffsetRef.current.x, maxLeft));
            const nextTop = Math.max(12, Math.min(e.clientY - dragOffsetRef.current.y, maxTop));
            setPopoverPos({ top: nextTop, left: nextLeft });
        };

        const handleMouseUp = () => {
            setIsDragging(false);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging]);

    const handleHeaderMouseDown = (e) => {
        if (e.button !== 0 || e.target.closest('button')) return;
        e.preventDefault();
        e.stopPropagation();

        const rect = popoverRef.current?.getBoundingClientRect();
        dragOffsetRef.current = {
            x: e.clientX - (rect?.left ?? popoverPos.left),
            y: e.clientY - (rect?.top ?? popoverPos.top),
        };
        hasManuallyMovedRef.current = true;
        setIsDragging(true);
    };

    const handleRawChange = (e) => {
        const nextVal = e.target.value;
        setDraftLatex(nextVal);
        if (mfRef.current && mfRef.current.value !== nextVal) {
            mfRef.current.value = nextVal;
        }
    };

    const handleToggleKeyboard = () => {
        const kbd = typeof window !== 'undefined' ? window.mathVirtualKeyboard : null;
        if (!kbd) return;
        mfRef.current?.focus?.();
        if (kbd.visible) {
            kbd.hide();
        } else {
            kbd.show();
        }
        requestAnimationFrame(() => repositionPopover());
    };

    const handleToggleRaw = () => {
        setShowRaw((prev) => !prev);
        requestAnimationFrame(() => repositionPopover());
    };

    const handlePopoverKeyDown = (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
            e.preventDefault();
            handleCancel();
        } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleApply();
        } else if ((e.shiftKey || e.altKey) && e.key === 'Enter') {
            e.preventDefault();
            handleAddNewLine();
        }
    };

    const isMultiline = MULTILINE_ENV_REGEX.test(draftLatex);

    return (
        <NodeViewWrapper
            as="span"
            className={`tiptap-math-node ${isDisplay ? 'is-display' : 'is-inline'} ${selected ? 'is-selected' : ''}`}
            contentEditable={false}
        >
            <span
                ref={chipRef}
                role={isEditable ? 'button' : undefined}
                tabIndex={isEditable ? 0 : undefined}
                className={`tiptap-math-chip ${isOpen ? 'is-editing' : ''}`}
                onClick={handleOpen}
                onKeyDown={(e) => {
                    if (isEditable && (e.key === 'Enter' || e.key === ' ')) {
                        handleOpen(e);
                    }
                }}
                title={isEditable ? 'Click to edit equation visually' : 'Equation'}
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />

            {isOpen &&
                createPortal(
                    <div
                        ref={popoverRef}
                        className="tiptap-math-popover"
                        style={{ top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onKeyDown={handlePopoverKeyDown}
                    >
                        <div
                            className={`tiptap-math-popover-header ${isDragging ? 'is-dragging' : ''}`}
                            onMouseDown={handleHeaderMouseDown}
                        >
                            <span className="tiptap-math-popover-title">Edit Equation</span>
                            <div className="tiptap-math-popover-header-actions">
                                <button
                                    type="button"
                                    className={`tiptap-math-popover-btn ${isInlineMode ? 'active' : ''}`}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                        setDraftOpen('\\(');
                                        setDraftClose('\\)');
                                    }}
                                    title="Use inline math delimiters \(...\)"
                                >
                                    Inline \(...\)
                                </button>
                                <button
                                    type="button"
                                    className={`tiptap-math-popover-btn ${!isInlineMode ? 'active' : ''}`}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                        setDraftOpen('\\[');
                                        setDraftClose('\\]');
                                    }}
                                    title="Use display math delimiters \[...\]"
                                >
                                    Display \[...\]
                                </button>
                                <button
                                    type="button"
                                    className="tiptap-math-popover-btn"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={handleAddNewLine}
                                    disabled={!mathliveReady}
                                    title="Add a new line to equation (Shift+Enter)"
                                >
                                    + New Line
                                </button>
                                <button
                                    type="button"
                                    className="tiptap-math-popover-btn danger"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={handleDeleteLine}
                                    disabled={!mathliveReady || !isMultiline}
                                    title="Delete current line from multi-line equation"
                                >
                                    Delete Line
                                </button>
                                <button
                                    type="button"
                                    className="tiptap-math-popover-btn"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={handleToggleKeyboard}
                                    disabled={!mathliveReady}
                                    title="Show or hide visual symbol keyboard"
                                >
                                    Keyboard
                                </button>
                            </div>
                        </div>

                        <div className="tiptap-math-popover-body">
                            {mathliveReady ? (
                                <math-field ref={mfRef} className="tiptap-mathlive-field" />
                            ) : (
                                <div className="tiptap-math-loading">Loading math editor...</div>
                            )}

                            <div className="tiptap-math-raw-section">
                                <button
                                    type="button"
                                    className="tiptap-math-raw-toggle"
                                    onClick={handleToggleRaw}
                                >
                                    {showRaw ? 'Hide Raw LaTeX' : 'Raw LaTeX'}
                                </button>
                                {showRaw && (
                                    <>
                                        <textarea
                                            className="tiptap-math-raw-input"
                                            value={draftLatex}
                                            onChange={handleRawChange}
                                            spellCheck={false}
                                            rows={2}
                                            placeholder="Enter LaTeX..."
                                        />
                                        {rawLatexError && (
                                            <div className="tiptap-math-syntax-error" role="alert">
                                                {rawLatexError}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="tiptap-math-popover-footer">
                            <button
                                type="button"
                                className="tiptap-math-popover-btn danger"
                                onClick={handleDelete}
                            >
                                Delete
                            </button>
                            <div className="tiptap-math-popover-footer-right">
                                <button
                                    type="button"
                                    className="tiptap-math-popover-btn"
                                    onClick={handleCancel}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className="tiptap-math-popover-btn primary"
                                    onClick={handleApply}
                                    title="Apply changes (Ctrl+Enter)"
                                >
                                    Apply
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </NodeViewWrapper>
    );
};

export default MathNodeView;
