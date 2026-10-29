/**
 * StructuredEditor.jsx
 *
 * A dual-mode editor that can display OCR content either as:
 *   - "raw"        → the existing plain textarea (raw HTML string)
 *   - "structured"  → rendered HTML with contentEditable cells/paragraphs
 *
 * The structured view parses the raw HTML string, renders real <table>s
 * with editable cells, and serializes any edits back to the same HTML
 * format when the user switches mode or when we need to save.
 */
import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import './StructuredEditor.css';

/* ───────────── helpers ───────────── */

/**
 * Checks whether a string contains any HTML-table markup.
 * Returns true if at least one <table> tag is found.
 */
const hasTableMarkup = (html) => /<table[\s>]/i.test(html || '');

/**
 * Parses a raw OCR HTML string into a structured representation:
 *   [
 *     { type: 'text',  content: '...' },       // free text / <br> block
 *     { type: 'table', rows: [['cell','cell'], ...] },
 *     ...
 *   ]
 *
 * Strategy: use a temporary DOM container to parse the HTML, then walk
 * the children and group them into "table" and "text" blocks.
 */
function parseHtmlToBlocks(html) {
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
                    // Keep the innerHTML of the cell (may contain <br>, nested tags)
                    cells.push(td.innerHTML);
                }
                if (cells.length > 0) rows.push(cells);
            }
            blocks.push({ type: 'table', rows });
        } else if (node.nodeType === Node.ELEMENT_NODE) {
            // Non-table element – serialize back to HTML and treat as text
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
 * Serializes the block structure back to an HTML string identical in format
 * to the original OCR output.
 */
function blocksToHtml(blocks) {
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

/* ───────────── sub-components ───────────── */

/**
 * Editable free-text block.  Uses a contentEditable div so <br> tags
 * inside the text render naturally (line breaks) instead of showing as
 * literal "<br>" text.
 */
const EditableTextBlock = ({ content, onChange, fontSize, readOnly }) => {
    const ref = useRef(null);
    const lastHtml = useRef(content);

    // Sync when the prop changes externally (e.g. switching images)
    useEffect(() => {
        if (ref.current && content !== lastHtml.current) {
            ref.current.innerHTML = content;
            lastHtml.current = content;
        }
    }, [content]);

    // Set initial HTML
    useEffect(() => {
        if (ref.current) {
            ref.current.innerHTML = content;
            lastHtml.current = content;
        }
    }, []);

    const handleInput = useCallback(() => {
        if (ref.current) {
            const html = ref.current.innerHTML;
            lastHtml.current = html;
            onChange(html);
        }
    }, [onChange]);

    return (
        <div
            ref={ref}
            className="structured-text-block"
            contentEditable={!readOnly}
            suppressContentEditableWarning
            onInput={handleInput}
            style={{ fontSize: `${fontSize}px` }}
            spellCheck={false}
            data-placeholder="Empty block"
        />
    );
};

/**
 * An editable table cell.  Uses contentEditable so the user can click
 * directly into a cell to fix OCR errors.
 */
const EditableCell = ({ html, onChange, fontSize, readOnly }) => {
    const ref = useRef(null);
    const lastHtml = useRef(html);

    useEffect(() => {
        if (ref.current && html !== lastHtml.current) {
            ref.current.innerHTML = html;
            lastHtml.current = html;
        }
    }, [html]);

    useEffect(() => {
        if (ref.current) {
            ref.current.innerHTML = html;
            lastHtml.current = html;
        }
    }, []);

    const handleInput = useCallback(() => {
        if (ref.current) {
            const newHtml = ref.current.innerHTML;
            lastHtml.current = newHtml;
            onChange(newHtml);
        }
    }, [onChange]);

    return (
        <td
            ref={ref}
            className="structured-cell"
            contentEditable={!readOnly}
            suppressContentEditableWarning
            onInput={handleInput}
            style={{ fontSize: `${fontSize}px` }}
            spellCheck={false}
        />
    );
};

/**
 * A fully rendered, editable table block.
 */
const EditableTableBlock = ({ rows, onCellChange, fontSize, readOnly }) => {
    // Determine the max column count for colgroup sizing
    const maxCols = useMemo(() => Math.max(...rows.map((r) => r.length), 1), [rows]);

    return (
        <div className="structured-table-wrapper">
            <div className="structured-table-badge">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
                <span>Table · {rows.length} rows × {maxCols} cols</span>
            </div>
            <table className="structured-table">
                <tbody>
                    {rows.map((cells, ri) => (
                        <tr key={ri} className="structured-row">
                            <td className="structured-row-num">{ri + 1}</td>
                            {cells.map((cellHtml, ci) => (
                                <EditableCell
                                    key={`${ri}-${ci}`}
                                    html={cellHtml}
                                    onChange={(val) => onCellChange(ri, ci, val)}
                                    fontSize={fontSize}
                                    readOnly={readOnly}
                                />
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

/* ───────────── main component ───────────── */

/**
 * StructuredEditor
 *
 * Props:
 *   value        – the raw HTML/text string (controlled externally by Annotator)
 *   onChange      – called with the new raw string whenever the user edits
 *   fontSize      – current font size (px)
 *   placeholder   – placeholder text
 *   readOnly      – if true, editing is disabled
 *   editorRef     – forwarded ref for the raw textarea
 */
const StructuredEditor = ({ value, onChange, fontSize, placeholder, readOnly, editorRef }) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState('raw'); // 'raw' | 'structured'

    // Blocks are only computed when in structured mode
    const [blocks, setBlocks] = useState([]);

    // Detect if the content even has tables – if not, structured mode is less useful
    const contentHasTables = useMemo(() => hasTableMarkup(value), [value]);

    // When switching TO structured mode, parse the current raw value
    useEffect(() => {
        if (mode === 'structured') {
            setBlocks(parseHtmlToBlocks(value));
        }
    }, [mode]);

    // When activeKey changes externally (different image), re-parse if structured
    const valueRef = useRef(value);
    useEffect(() => {
        valueRef.current = value;
        if (mode === 'structured') {
            setBlocks(parseHtmlToBlocks(value));
        }
    }, [value]);

    // Serialize blocks back to raw HTML and propagate up
    const commitBlocks = useCallback(
        (updatedBlocks) => {
            setBlocks(updatedBlocks);
            const raw = blocksToHtml(updatedBlocks);
            onChange(raw);
        },
        [onChange],
    );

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

    // Switch mode handler – when switching from structured → raw, the latest
    // value is already propagated via onChange on every keystroke
    const handleModeSwitch = useCallback(
        (newMode) => {
            if (newMode === mode) return;
            setMode(newMode);
        },
        [mode],
    );

    return (
        <div className="structured-editor-root">
            {/* Mode toggle strip */}
            <div className="structured-mode-strip">
                <button
                    type="button"
                    className={`structured-mode-btn ${mode === 'raw' ? 'active' : ''}`}
                    onClick={() => handleModeSwitch('raw')}
                    title={t('annotator.rawMode', 'Raw text view')}
                >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                    <span>{t('annotator.rawMode', 'Raw')}</span>
                </button>
                <button
                    type="button"
                    className={`structured-mode-btn ${mode === 'structured' ? 'active' : ''}`}
                    onClick={() => handleModeSwitch('structured')}
                    title={t('annotator.structuredMode', 'Structured table view')}
                >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
                    <span>{t('annotator.structuredMode', 'Structured')}</span>
                </button>
                {mode === 'structured' && !contentHasTables && (
                    <span className="structured-no-table-hint">
                        {t('annotator.noTableDetected', 'No table tags detected in this content')}
                    </span>
                )}
            </div>

            {/* Raw textarea mode (existing behavior) */}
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
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default StructuredEditor;
