import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { NodeViewWrapper } from '@tiptap/react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import 'mathlive';
import 'mathlive/fonts.css';

const POPOVER_WIDTH = 380;
const POPOVER_ESTIMATED_HEIGHT = 240;

/**
 * Renders an inline or display LaTeX equation at rest using lightweight KaTeX,
 * and opens a floating MathLive visual equation editor popover on click so
 * non-technical annotators can edit equations visually—even inside narrow table cells.
 */
const MathNodeView = ({ node, updateAttributes, deleteNode, selected, editor }) => {
    const {
        latex = '',
        delimOpen = '\\[',
        delimClose = '\\]',
    } = node.attrs;

    const isDisplay = delimOpen === '\\[' || delimOpen === '$$';
    const isEditable = Boolean(editor?.isEditable);

    const [isOpen, setIsOpen] = useState(false);
    const [popoverPos, setPopoverPos] = useState({ top: 80, left: 80 });
    const [draftLatex, setDraftLatex] = useState(latex);
    const [draftOpen, setDraftOpen] = useState(delimOpen);
    const [draftClose, setDraftClose] = useState(delimClose);
    const [showRaw, setShowRaw] = useState(false);

    const chipRef = useRef(null);
    const popoverRef = useRef(null);
    const mfRef = useRef(null);
    const initialLatexRef = useRef(latex);

    const renderedHtml = useMemo(() => {
        try {
            return katex.renderToString(latex || '\\square', {
                throwOnError: false,
                displayMode: isDisplay,
            });
        } catch {
            return latex || '\\square';
        }
    }, [latex, isDisplay]);

    const hideVirtualKeyboard = useCallback(() => {
        if (typeof window !== 'undefined' && window.mathVirtualKeyboard) {
            window.mathVirtualKeyboard.hide();
        }
    }, []);

    const handleCancel = useCallback(() => {
        hideVirtualKeyboard();
        setIsOpen(false);
    }, [hideVirtualKeyboard]);

    const handleApply = useCallback(() => {
        const currentValue = mfRef.current ? mfRef.current.value : draftLatex;
        const cleaned = String(currentValue ?? '').trim();
        updateAttributes({
            latex: cleaned,
            delimOpen: draftOpen,
            delimClose: draftClose,
        });
        hideVirtualKeyboard();
        setIsOpen(false);
    }, [draftLatex, draftOpen, draftClose, updateAttributes, hideVirtualKeyboard]);

    const handleDelete = useCallback(() => {
        hideVirtualKeyboard();
        setIsOpen(false);
        deleteNode();
    }, [deleteNode, hideVirtualKeyboard]);

    const handleOpen = (e) => {
        if (!isEditable) return;
        e.preventDefault();
        e.stopPropagation();

        if (chipRef.current) {
            const rect = chipRef.current.getBoundingClientRect();
            const maxLeft = Math.max(12, window.innerWidth - POPOVER_WIDTH - 12);
            const left = Math.max(12, Math.min(rect.left, maxLeft));

            const fitsBelow = rect.bottom + 8 + POPOVER_ESTIMATED_HEIGHT <= window.innerHeight;
            const top = fitsBelow
                ? rect.bottom + 8
                : Math.max(12, rect.top - POPOVER_ESTIMATED_HEIGHT - 8);

            setPopoverPos({ top, left });
        }

        const startLatex = latex || '';
        initialLatexRef.current = startLatex;
        setDraftLatex(startLatex);
        setDraftOpen(delimOpen || '\\[');
        setDraftClose(delimClose || '\\]');
        setShowRaw(false);
        setIsOpen(true);
    };

    // Initialize the <math-field> custom element when the popover opens
    useEffect(() => {
        if (!isOpen) return undefined;

        const mf = mfRef.current;
        if (!mf) return undefined;

        mf.mathVirtualKeyboardPolicy = 'manual';
        mf.value = initialLatexRef.current;

        const handleInput = () => {
            setDraftLatex(mf.value);
        };

        mf.addEventListener('input', handleInput);

        const rafId = requestAnimationFrame(() => {
            mf.focus?.();
        });

        return () => {
            cancelAnimationFrame(rafId);
            mf.removeEventListener('input', handleInput);
            hideVirtualKeyboard();
        };
    }, [isOpen, hideVirtualKeyboard]);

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
    };

    const handlePopoverKeyDown = (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
            e.preventDefault();
            handleCancel();
        } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleApply();
        }
    };

    const isInlineMode = draftOpen === '\\(' || draftOpen === '$';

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
                        <div className="tiptap-math-popover-header">
                            <span className="tiptap-math-popover-title">Edit Equation</span>
                            <div className="tiptap-math-popover-header-actions">
                                <button
                                    type="button"
                                    className={`tiptap-math-popover-btn ${isInlineMode ? 'active' : ''}`}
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
                                    onClick={handleToggleKeyboard}
                                    title="Show or hide visual symbol keyboard"
                                >
                                    Keyboard
                                </button>
                            </div>
                        </div>

                        <div className="tiptap-math-popover-body">
                            <math-field ref={mfRef} className="tiptap-mathlive-field" />

                            <div className="tiptap-math-raw-section">
                                <button
                                    type="button"
                                    className="tiptap-math-raw-toggle"
                                    onClick={() => setShowRaw((prev) => !prev)}
                                >
                                    {showRaw ? 'Hide Raw LaTeX' : 'Raw LaTeX'}
                                </button>
                                {showRaw && (
                                    <textarea
                                        className="tiptap-math-raw-input"
                                        value={draftLatex}
                                        onChange={handleRawChange}
                                        spellCheck={false}
                                        rows={2}
                                        placeholder="Enter LaTeX..."
                                    />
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
