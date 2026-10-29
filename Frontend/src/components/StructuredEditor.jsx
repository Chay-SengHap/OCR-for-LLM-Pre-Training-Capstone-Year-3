/**
 * StructuredEditor.jsx
 *
 * A dual-mode editor that can display OCR content either as:
 *   - "raw"        → plain textarea (raw HTML / LaTeX string)
 *   - "structured"  → rendered tables + rendered KaTeX math + editable text
 *
 * Features:
 *   - Automatic detection and rendering of LaTeX math: \[...\], $$...$$, \(...\), $...$
 *   - Interactive Click-to-Edit math cards with:
 *       • Monospace LaTeX formula editor
 *       • Quick-insert symbol palette (\frac, \cdot, \times, P(A|B), etc.)
 *       • Instant live preview as you type
 *       • Keyboard shortcuts: Ctrl+Enter (Save), Esc (Cancel)
 *   - Full table parsing and rendering with editable cells and KaTeX support
 *   - Full Table Row & Column Management:
 *       • Insert Row Above / Below
 *       • Delete Row
 *       • Insert Column Left / Right
 *       • Delete Column
 *       • Quick Append Row & Column
 *       • Delete Table
 *   - Seamless two-way serialization: edits always round-trip to original OCR format
 */
import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './StructuredEditor.css';

/* ──────────────────────────────────────────────
   Regex & Detection Helpers
   ────────────────────────────────────────────── */

export const MATH_TOKEN_REGEX = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:\\\$|[^\$\n])+\$)/g;

export const hasTableMarkup = (html) => /<table[\s>]/i.test(html || '');

export const hasMathMarkup = (text) => {
    if (!text) return false;
    MATH_TOKEN_REGEX.lastIndex = 0;
    return MATH_TOKEN_REGEX.test(text);
};

export const countMathFormulas = (text) => {
    if (!text) return 0;
    MATH_TOKEN_REGEX.lastIndex = 0;
    const matches = text.match(MATH_TOKEN_REGEX);
    return matches ? matches.length : 0;
};

/**
 * Parses a string into segments of text and LaTeX math formulas.
 */
export function parseTextWithMath(text) {
    if (!text) return [];

    const tokens = [];
    let lastIndex = 0;
    let match;

    MATH_TOKEN_REGEX.lastIndex = 0;

    while ((match = MATH_TOKEN_REGEX.exec(text)) !== null) {
        const matchStart = match.index;
        const matchEnd = MATH_TOKEN_REGEX.lastIndex;
        const fullMatch = match[0];

        if (matchStart > lastIndex) {
            tokens.push({
                type: 'text',
                content: text.slice(lastIndex, matchStart),
            });
        }

        let isDisplay = true;
        let delimOpen = '';
        let delimClose = '';
        let latex = '';

        if (fullMatch.startsWith('$$') && fullMatch.endsWith('$$')) {
            isDisplay = true;
            delimOpen = '$$';
            delimClose = '$$';
            latex = fullMatch.slice(2, -2).trim();
        } else if (fullMatch.startsWith('\\[') && fullMatch.endsWith('\\]')) {
            isDisplay = true;
            delimOpen = '\\[';
            delimClose = '\\]';
            latex = fullMatch.slice(2, -2).trim();
        } else if (fullMatch.startsWith('\\(') && fullMatch.endsWith('\\)')) {
            isDisplay = false;
            delimOpen = '\\(';
            delimClose = '\\)';
            latex = fullMatch.slice(2, -2).trim();
        } else if (fullMatch.startsWith('$') && fullMatch.endsWith('$')) {
            isDisplay = false;
            delimOpen = '$';
            delimClose = '$';
            latex = fullMatch.slice(1, -1).trim();
        }

        tokens.push({
            type: 'math',
            raw: fullMatch,
            delimOpen,
            delimClose,
            latex,
            isDisplay,
        });

        lastIndex = matchEnd;
    }

    if (lastIndex < text.length) {
        tokens.push({
            type: 'text',
            content: text.slice(lastIndex),
        });
    }

    return tokens;
}

/**
 * Reconstructs a string from text and math tokens without losing any data.
 */
export function tokensToText(tokens) {
    return tokens
        .map((t) => {
            if (t.type === 'math') {
                return `${t.delimOpen} ${t.latex} ${t.delimClose}`;
            }
            return t.content;
        })
        .join('');
}

/**
 * Safely renders LaTeX to HTML using KaTeX.
 */
export function safeRenderLatex(latex, isDisplay = true) {
    try {
        return {
            html: katex.renderToString(latex || '...', {
                displayMode: isDisplay,
                throwOnError: false,
            }),
            error: null,
        };
    } catch (err) {
        return {
            html: null,
            error: err.message || 'Error rendering LaTeX',
        };
    }
}

/**
 * Replaces any LaTeX delimiters inside an HTML string with KaTeX rendered HTML.
 */
export function renderHtmlWithMath(html) {
    if (!html) return '';
    MATH_TOKEN_REGEX.lastIndex = 0;
    return html.replace(MATH_TOKEN_REGEX, (match) => {
        let latex = '';
        let isDisplay = false;
        if (match.startsWith('$$') && match.endsWith('$$')) {
            latex = match.slice(2, -2).trim();
            isDisplay = true;
        } else if (match.startsWith('\\[') && match.endsWith('\\]')) {
            latex = match.slice(2, -2).trim();
            isDisplay = true;
        } else if (match.startsWith('\\(') && match.endsWith('\\)')) {
            latex = match.slice(2, -2).trim();
            isDisplay = false;
        } else if (match.startsWith('$') && match.endsWith('$')) {
            latex = match.slice(1, -1).trim();
            isDisplay = false;
        }
        const { html: rendered } = safeRenderLatex(latex, isDisplay);
        return rendered || match;
    });
}

/**
 * Parses raw OCR content into blocks:
 *   [
 *     { type: 'text',  content: '...' },
 *     { type: 'table', rows: [['cell','cell'], ...] },
 *   ]
 */
export function parseHtmlToBlocks(html) {
    if (!html) return [{ type: 'text', content: '' }];

    const container = document.createElement('div');
    container.innerHTML = html;

    const blocks = [];
    let currentText = '';

    const flushText = () => {
        if (currentText.length > 0) {
            blocks.push({ type: 'text', content: currentText });
            currentText = '';
        }
    };

    for (const node of container.childNodes) {
        if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'TABLE') {
            flushText();
            const rows = [];
            for (const tr of node.querySelectorAll('tr')) {
                const cells = [];
                for (const td of tr.querySelectorAll('td, th')) {
                    cells.push(td.innerHTML);
                }
                if (cells.length > 0) rows.push(cells);
            }
            blocks.push({ type: 'table', rows });
        } else if (node.nodeType === Node.ELEMENT_NODE) {
            currentText += node.outerHTML;
        } else if (node.nodeType === Node.TEXT_NODE) {
            currentText += node.textContent;
        }
    }
    flushText();

    if (blocks.length === 0) {
        blocks.push({ type: 'text', content: html });
    }

    return blocks;
}

/**
 * Serializes block structure back to raw OCR HTML string.
 */
export function blocksToHtml(blocks) {
    return blocks
        .map((block) => {
            if (block.type === 'text') {
                return block.content;
            }
            if (block.type === 'table') {
                const rowsHtml = block.rows
                    .map((cells) => {
                        const tds = cells.map((c) => `<td>${c}</td>`).join('');
                        return `<tr>${tds}</tr>`;
                    })
                    .join('');
                return `<table>${rowsHtml}</table>`;
            }
            return '';
        })
        .join('');
}

/* ──────────────────────────────────────────────
   Subcomponents
   ────────────────────────────────────────────── */

/**
 * Auto-resizing textarea that grows with its content.
 */
const AutoResizingTextarea = ({ value, onChange, placeholder, style, className, readOnly, ...props }) => {
    const textareaRef = useRef(null);

    const adjustHeight = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.max(el.scrollHeight, 28)}px`;
    }, []);

    useEffect(() => {
        adjustHeight();
    }, [value, adjustHeight]);

    return (
        <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => {
                onChange(e.target.value);
                adjustHeight();
            }}
            placeholder={placeholder}
            className={className}
            style={{
                resize: 'none',
                overflow: 'hidden',
                ...style,
            }}
            readOnly={readOnly}
            spellCheck={false}
            rows={1}
            {...props}
        />
    );
};

// Math symbol palette shortcuts for annotators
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
const EditableMathBlock = ({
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
    const [copied, setCopied] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        setEditValue(latex);
    }, [latex]);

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
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/></svg>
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
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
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
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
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
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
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

/**
 * Editable text block that parses and displays both Khmer/plain text and LaTeX math formulas.
 */
const EditableTextBlock = ({ content, onChange, fontSize, readOnly, blockIndex }) => {
    const [viewMode, setViewMode] = useState('visual'); // 'visual' | 'source'

    const tokens = useMemo(() => parseTextWithMath(content), [content]);

    const handleTokenTextChange = (tokenIndex, newText) => {
        const next = [...tokens];
        next[tokenIndex] = { ...next[tokenIndex], content: newText };
        onChange(tokensToText(next));
    };

    const handleTokenMathChange = (tokenIndex, newLatex) => {
        const next = [...tokens];
        next[tokenIndex] = { ...next[tokenIndex], latex: newLatex };
        onChange(tokensToText(next));
    };

    const handleAddEquation = () => {
        const formulaTemplate = '\n\\[ P(X) = \\frac{a}{b} \\]\n';
        onChange((content || '') + formulaTemplate);
    };

    // If viewing as raw text source for bulk edits:
    if (viewMode === 'source') {
        return (
            <div className="structured-text-segment-container">
                <div className="structured-block-header">
                    <span className="structured-block-title">Text & Math Block (Source)</span>
                    <button
                        type="button"
                        className="structured-view-toggle-btn"
                        onClick={() => setViewMode('visual')}
                    >
                        👁️ Switch to Visual Math
                    </button>
                </div>
                <AutoResizingTextarea
                    value={content}
                    onChange={onChange}
                    className="structured-plain-textarea"
                    style={{ fontSize: `${fontSize}px` }}
                    readOnly={readOnly}
                    placeholder="Enter text or LaTeX math..."
                />
            </div>
        );
    }

    let mathCounter = 0;

    return (
        <div className="structured-text-segment-container">
            {tokens.length > 1 && (
                <div className="structured-block-header">
                    <span className="structured-block-title">
                        Text & Equations ({tokens.filter((t) => t.type === 'math').length} formula{tokens.filter((t) => t.type === 'math').length === 1 ? '' : 's'})
                    </span>
                    <button
                        type="button"
                        className="structured-view-toggle-btn"
                        onClick={() => setViewMode('source')}
                        title="Edit entire block as raw text"
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                        <span>Edit Raw Text</span>
                    </button>
                </div>
            )}

            <div className="structured-tokens-flow">
                {tokens.map((token, ti) => {
                    if (token.type === 'math') {
                        const mIndex = mathCounter++;
                        return (
                            <EditableMathBlock
                                key={`math-${blockIndex}-${ti}`}
                                latex={token.latex}
                                delimOpen={token.delimOpen}
                                delimClose={token.delimClose}
                                isDisplay={token.isDisplay}
                                onChange={(val) => handleTokenMathChange(ti, val)}
                                fontSize={fontSize}
                                readOnly={readOnly}
                                index={mIndex}
                            />
                        );
                    }

                    // Pure whitespace separators between formulas
                    if (!token.content.trim()) {
                        return <div key={`sep-${blockIndex}-${ti}`} className="structured-token-spacing" />;
                    }

                    return (
                        <div key={`txt-${blockIndex}-${ti}`} className="structured-text-segment-box">
                            <AutoResizingTextarea
                                value={token.content}
                                onChange={(val) => handleTokenTextChange(ti, val)}
                                className="structured-text-segment-input"
                                style={{ fontSize: `${fontSize}px` }}
                                readOnly={readOnly}
                                placeholder="Text paragraph..."
                            />
                        </div>
                    );
                })}
            </div>

            {!readOnly && (
                <div className="structured-block-footer">
                    <button
                        type="button"
                        className="structured-add-equation-btn"
                        onClick={handleAddEquation}
                        title="Add a new LaTeX equation formula"
                    >
                        <span className="add-plus-icon">+</span>
                        <span>Add Math Equation</span>
                    </button>
                </div>
            )}
        </div>
    );
};

/**
 * An editable table cell with math rendering support.
 */
const EditableCell = ({ html, onChange, fontSize, readOnly }) => {
    const [isEditing, setIsEditing] = useState(false);
    const ref = useRef(null);
    const lastHtml = useRef(html);

    const hasMath = useMemo(() => hasMathMarkup(html), [html]);

    // Keep DOM updated when not actively editing
    useEffect(() => {
        if (ref.current && !isEditing && html !== lastHtml.current) {
            ref.current.innerHTML = hasMath ? renderHtmlWithMath(html) : html;
            lastHtml.current = html;
        }
    }, [html, isEditing, hasMath]);

    useEffect(() => {
        if (ref.current) {
            ref.current.innerHTML = hasMath ? renderHtmlWithMath(html) : html;
            lastHtml.current = html;
        }
    }, []);

    const handleFocus = () => {
        if (readOnly) return;
        setIsEditing(true);
        if (ref.current) {
            ref.current.innerHTML = html; // Reveal raw text / LaTeX for editing
        }
    };

    const handleBlur = () => {
        setIsEditing(false);
        if (ref.current) {
            const raw = ref.current.innerHTML;
            lastHtml.current = raw;
            onChange(raw);
            if (hasMathMarkup(raw)) {
                ref.current.innerHTML = renderHtmlWithMath(raw);
            }
        }
    };

    const handleInput = () => {
        if (ref.current) {
            const raw = ref.current.innerHTML;
            lastHtml.current = raw;
            onChange(raw);
        }
    };

    return (
        <td
            ref={ref}
            className={`structured-cell ${hasMath ? 'has-math' : ''}`}
            contentEditable={!readOnly}
            suppressContentEditableWarning
            onFocus={handleFocus}
            onBlur={handleBlur}
            onInput={handleInput}
            style={{ fontSize: `${fontSize}px` }}
            spellCheck={false}
        />
    );
};

/**
 * A fully rendered, editable table block with complete row & column management.
 */
const EditableTableBlock = ({
    rows,
    onCellChange,
    onAddRow,
    onDeleteRow,
    onAddColumn,
    onDeleteColumn,
    onDeleteTable,
    fontSize,
    readOnly,
}) => {
    const maxCols = useMemo(() => Math.max(...rows.map((r) => r.length), 1), [rows]);

    return (
        <div className="structured-table-wrapper">
            {/* Table Header Bar with Meta & Quick Actions */}
            <div className="structured-table-badge">
                <div className="structured-table-badge-info">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
                    <span>Table · {rows.length} rows × {maxCols} cols</span>
                </div>
                {!readOnly && (
                    <div className="structured-table-actions">
                        <button
                            type="button"
                            className="structured-table-btn"
                            onClick={() => onAddRow(-1)}
                            title="Add a new row at the bottom"
                        >
                            <span>+ Row</span>
                        </button>
                        <button
                            type="button"
                            className="structured-table-btn"
                            onClick={() => onAddColumn(-1)}
                            title="Add a new column at the right"
                        >
                            <span>+ Col</span>
                        </button>
                        <button
                            type="button"
                            className="structured-table-btn delete-table-btn"
                            onClick={onDeleteTable}
                            title="Delete this entire table"
                        >
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            <span>Delete</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Scrollable Table View with Column and Row Controls */}
            <div className="structured-table-scroll-container">
                <table className="structured-table">
                    {!readOnly && (
                        <thead>
                            <tr className="structured-table-col-header-row">
                                <th className="structured-corner-cell">#</th>
                                {Array.from({ length: maxCols }).map((_, ci) => (
                                    <th key={`col-head-${ci}`} className="structured-col-header-cell">
                                        <div className="structured-col-header-content">
                                            <span className="structured-col-label">
                                                {String.fromCharCode(65 + (ci % 26))}
                                            </span>
                                            <div className="structured-col-actions">
                                                <button
                                                    type="button"
                                                    className="structured-mini-btn add-btn"
                                                    onClick={() => onAddColumn(ci + 1)}
                                                    title={`Insert column after ${String.fromCharCode(65 + (ci % 26))}`}
                                                >
                                                    +
                                                </button>
                                                {maxCols > 1 && (
                                                    <button
                                                        type="button"
                                                        className="structured-mini-btn del-btn"
                                                        onClick={() => onDeleteColumn(ci)}
                                                        title={`Delete column ${String.fromCharCode(65 + (ci % 26))}`}
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                    )}
                    <tbody>
                        {rows.map((cells, ri) => (
                            <tr key={ri} className="structured-row">
                                <td className="structured-row-num">
                                    <div className="structured-row-num-content">
                                        <span className="row-num-label">{ri + 1}</span>
                                        {!readOnly && (
                                            <div className="structured-row-actions">
                                                <button
                                                    type="button"
                                                    className="structured-mini-btn add-btn"
                                                    onClick={() => onAddRow(ri + 1)}
                                                    title={`Insert row below row ${ri + 1}`}
                                                >
                                                    +
                                                </button>
                                                {rows.length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="structured-mini-btn del-btn"
                                                        onClick={() => onDeleteRow(ri)}
                                                        title={`Delete row ${ri + 1}`}
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </td>
                                {Array.from({ length: maxCols }).map((_, ci) => {
                                    const cellHtml = cells[ci] !== undefined ? cells[ci] : '';
                                    return (
                                        <EditableCell
                                            key={`${ri}-${ci}`}
                                            html={cellHtml}
                                            onChange={(val) => onCellChange(ri, ci, val)}
                                            fontSize={fontSize}
                                            readOnly={readOnly}
                                        />
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Bottom bar for quick row append */}
            {!readOnly && (
                <div className="structured-table-bottom-bar">
                    <button
                        type="button"
                        className="structured-table-add-row-btn"
                        onClick={() => onAddRow(-1)}
                        title="Add a new empty row at the bottom"
                    >
                        <span>+ Add Row Below</span>
                    </button>
                </div>
            )}
        </div>
    );
};

/* ──────────────────────────────────────────────
   Main Component
   ────────────────────────────────────────────── */

const StructuredEditor = ({ value, onChange, fontSize, placeholder, readOnly, editorRef }) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState('structured'); // default to structured for visual convenience

    const [blocks, setBlocks] = useState([]);

    const contentHasTables = useMemo(() => hasTableMarkup(value), [value]);
    const mathCount = useMemo(() => countMathFormulas(value), [value]);
    const tableCount = useMemo(() => {
        if (!contentHasTables) return 0;
        const matches = (value || '').match(/<table[\s>]/gi);
        return matches ? matches.length : 0;
    }, [contentHasTables, value]);

    // When switching TO structured mode or value changes, re-parse
    useEffect(() => {
        if (mode === 'structured') {
            setBlocks(parseHtmlToBlocks(value));
        }
    }, [mode, value]);

    const handleTextBlockChange = useCallback(
        (blockIndex, newContent) => {
            setBlocks((prev) => {
                const next = [...prev];
                next[blockIndex] = { ...next[blockIndex], content: newContent };
                const raw = blocksToHtml(next);
                onChange(raw);
                return next;
            });
        },
        [onChange],
    );

    const handleCellChange = useCallback(
        (blockIndex, rowIndex, colIndex, newHtml) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const newRows = tableBlock.rows.map((r) => [...r]);
                if (!newRows[rowIndex]) return prev;
                newRows[rowIndex][colIndex] = newHtml;
                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                const raw = blocksToHtml(next);
                onChange(raw);
                return next;
            });
        },
        [onChange],
    );

    /* ── Table Row & Column Management Handlers ── */

    const handleAddRow = useCallback(
        (blockIndex, atIndex = -1) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const maxCols = Math.max(...tableBlock.rows.map((r) => r.length), 1);
                const newEmptyRow = Array(maxCols).fill('');
                const newRows = tableBlock.rows.map((r) => [...r]);
                if (atIndex >= 0 && atIndex <= newRows.length) {
                    newRows.splice(atIndex, 0, newEmptyRow);
                } else {
                    newRows.push(newEmptyRow);
                }
                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                const raw = blocksToHtml(next);
                onChange(raw);
                return next;
            });
        },
        [onChange],
    );

    const handleDeleteRow = useCallback(
        (blockIndex, rowIndex) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                if (tableBlock.rows.length <= 1) return prev; // Keep at least 1 row
                const newRows = tableBlock.rows.filter((_, idx) => idx !== rowIndex).map((r) => [...r]);
                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                const raw = blocksToHtml(next);
                onChange(raw);
                return next;
            });
        },
        [onChange],
    );

    const handleAddColumn = useCallback(
        (blockIndex, atColIndex = -1) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const maxCols = Math.max(...tableBlock.rows.map((r) => r.length), 1);
                const newRows = tableBlock.rows.map((row) => {
                    const nextRow = Array.from({ length: maxCols }, (_, i) => row[i] || '');
                    if (atColIndex >= 0 && atColIndex <= nextRow.length) {
                        nextRow.splice(atColIndex, 0, '');
                    } else {
                        nextRow.push('');
                    }
                    return nextRow;
                });
                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                const raw = blocksToHtml(next);
                onChange(raw);
                return next;
            });
        },
        [onChange],
    );

    const handleDeleteColumn = useCallback(
        (blockIndex, colIndex) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const maxCols = Math.max(...tableBlock.rows.map((r) => r.length), 1);
                if (maxCols <= 1) return prev; // Keep at least 1 column
                const newRows = tableBlock.rows.map((row) => {
                    const padded = Array.from({ length: maxCols }, (_, i) => row[i] || '');
                    return padded.filter((_, idx) => idx !== colIndex);
                });
                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                const raw = blocksToHtml(next);
                onChange(raw);
                return next;
            });
        },
        [onChange],
    );

    const handleDeleteTable = useCallback(
        (blockIndex) => {
            setBlocks((prev) => {
                const next = prev.filter((_, idx) => idx !== blockIndex);
                const raw = blocksToHtml(next);
                onChange(raw);
                return next;
            });
        },
        [onChange],
    );

    const handleInsertEquation = () => {
        const formulaTemplate = '\n\\[ P(X) = \\frac{a}{b} \\]\n';
        onChange((value || '') + formulaTemplate);
    };

    const handleInsertTable = () => {
        const tableTemplate = '\n<table><tr><td>Item</td><td>Value</td></tr><tr><td>1</td><td>100</td></tr></table>\n';
        onChange((value || '') + tableTemplate);
    };

    return (
        <div className="structured-editor-root">
            {/* Mode toggle strip */}
            <div className="structured-mode-strip">
                <div className="structured-mode-btn-group">
                    <button
                        type="button"
                        className={`structured-mode-btn ${mode === 'raw' ? 'active' : ''}`}
                        onClick={() => setMode('raw')}
                        title={t('annotator.rawMode', 'Raw text & code view')}
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                        <span>{t('annotator.rawMode', 'Raw')}</span>
                    </button>
                    <button
                        type="button"
                        className={`structured-mode-btn ${mode === 'structured' ? 'active' : ''}`}
                        onClick={() => setMode('structured')}
                        title={t('annotator.structuredMode', 'Structured visual view')}
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
                        <span>{t('annotator.structuredMode', 'Structured')}</span>
                    </button>
                </div>

                {/* Status indicators */}
                <div className="structured-stats-group">
                    {tableCount > 0 && (
                        <span className="structured-stat-chip table-chip">
                            📊 {tableCount} {tableCount === 1 ? 'Table' : 'Tables'}
                        </span>
                    )}
                    {mathCount > 0 && (
                        <span className="structured-stat-chip math-chip">
                            ∑ {mathCount} {mathCount === 1 ? 'Formula' : 'Formulas'}
                        </span>
                    )}
                    {tableCount === 0 && mathCount === 0 && mode === 'structured' && (
                        <span className="structured-no-table-hint">
                            Plain text (no tables or math formulas)
                        </span>
                    )}
                </div>

                {/* Quick insert tools */}
                {!readOnly && mode === 'structured' && (
                    <div className="structured-tools-group">
                        <button
                            type="button"
                            className="structured-tool-btn"
                            onClick={handleInsertEquation}
                            title="Insert LaTeX formula"
                        >
                            <span>+ Equation</span>
                        </button>
                        <button
                            type="button"
                            className="structured-tool-btn"
                            onClick={handleInsertTable}
                            title="Insert HTML table"
                        >
                            <span>+ Table</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Raw textarea mode */}
            {mode === 'raw' && (
                <textarea
                    ref={editorRef}
                    className="text-editor"
                    style={{ fontSize: `${fontSize}px` }}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    spellCheck={false}
                    placeholder={placeholder}
                    readOnly={readOnly}
                />
            )}

            {/* Structured rendered mode */}
            {mode === 'structured' && (
                <div
                    className="structured-view"
                    style={{ fontSize: `${fontSize}px` }}
                >
                    {blocks.map((block, bi) => {
                        if (block.type === 'table') {
                            return (
                                <EditableTableBlock
                                    key={`table-${bi}`}
                                    rows={block.rows}
                                    onCellChange={(ri, ci, val) =>
                                        handleCellChange(bi, ri, ci, val)
                                    }
                                    onAddRow={(atIndex) => handleAddRow(bi, atIndex)}
                                    onDeleteRow={(ri) => handleDeleteRow(bi, ri)}
                                    onAddColumn={(atColIndex) => handleAddColumn(bi, atColIndex)}
                                    onDeleteColumn={(ci) => handleDeleteColumn(bi, ci)}
                                    onDeleteTable={() => handleDeleteTable(bi)}
                                    fontSize={fontSize}
                                    readOnly={readOnly}
                                />
                            );
                        }
                        return (
                            <EditableTextBlock
                                key={`text-${bi}`}
                                content={block.content}
                                onChange={(val) => handleTextBlockChange(bi, val)}
                                fontSize={fontSize}
                                readOnly={readOnly}
                                blockIndex={bi}
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default StructuredEditor;
