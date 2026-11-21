import { useState, useRef, useEffect, useMemo } from 'react';
import { safeRenderLatex } from './parser.js';

// Common LaTeX math symbols palette for annotators
const MATH_SYMBOLS = [
    { label: '\\frac{a}{b}', snippet: '\\frac{a}{b}', title: 'Fraction' },
    { label: '\\cdot', snippet: '\\cdot ', title: 'Multiplication Dot' },
    { label: '\\times', snippet: '\\times ', title: 'Times' },
    { label: '\\sqrt{x}', snippet: '\\sqrt{x}', title: 'Square Root' },
    { label: 'x^{2}', snippet: '^{2}', title: 'Superscript / Power' },
    { label: 'x_{1}', snippet: '_{1}', title: 'Subscript' },
    { label: '=', snippet: ' = ', title: 'Equals' },
    { label: '\\pm', snippet: '\\pm ', title: 'Plus/Minus' },
    { label: '\\approx', snippet: '\\approx ', title: 'Approximately' },
    { label: '\\neq', snippet: '\\neq ', title: 'Not Equal' },
    { label: '\\le', snippet: '\\le ', title: 'Less Than or Equal' },
    { label: '\\ge', snippet: '\\ge ', title: 'Greater Than or Equal' },
    { label: 'P(A|B)', snippet: 'P(A|B)', title: 'Conditional Probability' },
    { label: '\\sum', snippet: '\\sum_{i=1}^{n} ', title: 'Summation' },
    { label: '\\pi', snippet: '\\pi ', title: 'Pi' },
    { label: '\\alpha', snippet: '\\alpha ', title: 'Alpha' },
];

/**
 * Interactive Math Formula Block:
 *   - Displays rendered KaTeX equation when viewing
 *   - On click: expands into an inline LaTeX editor with Live Preview & Symbol Palette
 */
export const EditableMathBlock = ({
    latex,
    delimOpen = '\\[',
    delimClose = '\\]',
    isDisplay = true,
    onChange,
    fontSize,
    readOnly,
    index,
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editValue, setEditValue] = useState(latex);
    const [prevLatex, setPrevLatex] = useState(latex);
    const [copied, setCopied] = useState(false);
    const inputRef = useRef(null);

    // Sync state when prop changes without causing cascading renders
    if (latex !== prevLatex) {
        setPrevLatex(latex);
        setEditValue(latex);
    }

    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isEditing]);

    const renderedMain = useMemo(() => safeRenderLatex(latex, isDisplay), [latex, isDisplay]);
    const livePreview = useMemo(() => safeRenderLatex(editValue, isDisplay), [editValue, isDisplay]);

    const handleSave = () => {
        onChange(editValue.trim());
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditValue(latex);
        setIsEditing(false);
    };

    const handleKeyDown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSave();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            handleCancel();
        }
    };

    const handleCopy = (e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(`${delimOpen} ${latex} ${delimClose}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const insertSnippet = (snippet) => {
        if (!inputRef.current) return;
        const input = inputRef.current;
        const start = input.selectionStart || 0;
        const end = input.selectionEnd || 0;
        const next = editValue.substring(0, start) + snippet + editValue.substring(end);
        setEditValue(next);
        setTimeout(() => {
            input.focus();
            const pos = start + snippet.length;
            input.setSelectionRange(pos, pos);
        }, 0);
    };

    if (isEditing) {
        return (
            <div className="structured-math-editor-card">
                <div className="structured-math-editor-header">
                    <div className="structured-math-editor-title">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <path d="M8 12h8" />
                            <path d="M12 8v8" />
                        </svg>
                        <span>Edit Formula · LaTeX ({delimOpen}...{delimClose})</span>
                    </div>
                    <div className="structured-math-shortcuts-hint">
                        <span><kbd>Ctrl+Enter</kbd> Save</span>
                        <span><kbd>Esc</kbd> Cancel</span>
                    </div>
                </div>

                <div className="structured-math-input-wrapper">
                    <textarea
                        ref={inputRef}
                        className="structured-math-textarea"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Type LaTeX expression here..."
                        spellCheck={false}
                        rows={2}
                    />
                </div>

                {/* Symbol helper palette */}
                <div className="structured-math-palette">
                    <span className="structured-palette-label">Insert:</span>
                    <div className="structured-palette-buttons">
                        {MATH_SYMBOLS.map((sym) => (
                            <button
                                key={sym.label}
                                type="button"
                                className="structured-palette-btn"
                                onClick={() => insertSnippet(sym.snippet)}
                                title={sym.title}
                            >
                                {sym.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Real-time live KaTeX preview */}
                <div className="structured-math-preview-panel">
                    <div className="structured-preview-header">Live Preview:</div>
                    <div
                        className="structured-math-preview-output"
                        style={{ fontSize: `${Math.max(fontSize, 16)}px` }}
                        dangerouslySetInnerHTML={{ __html: livePreview.html || '<span class="structured-empty-math">Empty formula</span>' }}
                    />
                    {livePreview.error && (
                        <div className="structured-math-error-msg">{livePreview.error}</div>
                    )}
                </div>

                {/* Action buttons */}
                <div className="structured-math-editor-actions">
                    <button
                        type="button"
                        className="structured-math-cancel-btn"
                        onClick={handleCancel}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="structured-math-save-btn"
                        onClick={handleSave}
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <polyline points="20 6 9 17 4 12" />
                        </svg>
                        <span>Apply Formula</span>
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            className="structured-math-card"
            onClick={() => !readOnly && setIsEditing(true)}
            title={readOnly ? 'Formula' : 'Click to edit LaTeX formula'}
        >
            <div className="structured-math-card-bar">
                <div className="structured-math-badge">
                    <span className="math-sigma-symbol">∑</span>
                    <span>Equation {index !== undefined ? `#${index + 1}` : ''}</span>
                    <span className="math-delim-tag">{delimOpen}...{delimClose}</span>
                </div>
                <div className="structured-math-card-actions">
                    <button
                        type="button"
                        className="structured-math-action-btn"
                        onClick={handleCopy}
                        title="Copy LaTeX"
                    >
                        {copied ? (
                            <span className="math-copied-text">Copied!</span>
                        ) : (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                        )}
                    </button>
                    {!readOnly && (
                        <button
                            type="button"
                            className="structured-math-action-btn edit-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsEditing(true);
                            }}
                            title="Edit LaTeX"
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 20h9" />
                                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                            </svg>
                            <span>Edit</span>
                        </button>
                    )}
                </div>
            </div>

            <div
                className="structured-math-rendered"
                style={{ fontSize: `${Math.max(fontSize, 15)}px` }}
                dangerouslySetInnerHTML={{ __html: renderedMain.html || '<span class="structured-empty-math">Empty formula</span>' }}
            />
            {!readOnly && (
                <div className="structured-math-hover-hint">
                    Click to edit equation
                </div>
            )}
        </div>
    );
};

export default EditableMathBlock;
