/**
 * StructuredEditor.jsx
 *
 * A dual-mode editor for Khmer OCR transcription and verification:
 *   - "raw"        → plain textarea (raw text, HTML table tags, LaTeX formulas)
 *   - "structured" → rendered interactive tables + KaTeX math cards + editable text
 */
import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import 'katex/dist/katex.min.css';
import './StructuredEditor.css';

import {
    hasTableMarkup,
    countMathFormulas,
    parseHtmlToBlocks,
    blocksToHtml,
    mergeCellRight,
    mergeCellDown,
    splitCell,
    toggleCellHeader,
} from './parser.js';
import EditableTextBlock from './EditableTextBlock.jsx';
import EditableTableBlock from './EditableTableBlock.jsx';

export const StructuredEditor = ({
    value = '',
    onChange,
    fontSize = 15,
    placeholder,
    readOnly = false,
    editorRef,
}) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState('structured'); // default to structured
    const [blocks, setBlocks] = useState([]);
    const lastEmittedRef = useRef(null);

    const contentHasTables = useMemo(() => hasTableMarkup(value), [value]);
    const mathCount = useMemo(() => countMathFormulas(value), [value]);
    const tableCount = useMemo(() => {
        if (!contentHasTables) return 0;
        const matches = (value || '').match(/<table[\s>]/gi);
        return matches ? matches.length : 0;
    }, [contentHasTables, value]);

    // Only re-parse if value changed externally (not from structured mode's own emissions)
    useEffect(() => {
        if (mode === 'structured') {
            if (value !== lastEmittedRef.current) {
                setBlocks(parseHtmlToBlocks(value));
            }
        } else {
            // Leaving structured mode invalidates lastEmittedRef so switching back always re-parses
            lastEmittedRef.current = null;
        }
    }, [mode, value]);

    const updateAndEmit = useCallback(
        (nextBlocks) => {
            const raw = blocksToHtml(nextBlocks);
            lastEmittedRef.current = raw;
            onChange(raw);
        },
        [onChange]
    );

    const handleTextBlockChange = useCallback(
        (blockIndex, newContent) => {
            setBlocks((prev) => {
                const next = [...prev];
                next[blockIndex] = { ...next[blockIndex], content: newContent };
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleCellChange = useCallback(
        (blockIndex, rowIndex, colIndex, newHtml) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const newRows = tableBlock.rows.map((r) => [...r]);
                if (!newRows[rowIndex]) return prev;

                const existingCell = newRows[rowIndex][colIndex];
                if (typeof existingCell === 'object' && existingCell !== null) {
                    newRows[rowIndex][colIndex] = { ...existingCell, html: newHtml };
                } else {
                    newRows[rowIndex][colIndex] = { tag: 'td', html: newHtml };
                }

                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    /* ── Table Row & Column Management Handlers ── */

    const handleAddRow = useCallback(
        (blockIndex, atIndex = -1) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const maxCols = Math.max(...tableBlock.rows.map((r) => (Array.isArray(r) ? r.length : 1)), 1);
                const newEmptyRow = Array.from({ length: maxCols }, () => ({ tag: 'td', html: '' }));
                const newRows = tableBlock.rows.map((r) => [...r]);

                if (atIndex >= 0 && atIndex <= newRows.length) {
                    newRows.splice(atIndex, 0, newEmptyRow);
                } else {
                    newRows.push(newEmptyRow);
                }

                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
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
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleAddColumn = useCallback(
        (blockIndex, atColIndex = -1) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const maxCols = Math.max(...tableBlock.rows.map((r) => (Array.isArray(r) ? r.length : 1)), 1);
                const newRows = tableBlock.rows.map((row) => {
                    const nextRow = Array.from({ length: maxCols }, (_, i) => {
                        const c = row[i];
                        return typeof c === 'object' && c !== null ? { ...c } : { tag: 'td', html: c || '' };
                    });
                    const emptyCell = { tag: 'td', html: '' };
                    if (atColIndex >= 0 && atColIndex <= nextRow.length) {
                        nextRow.splice(atColIndex, 0, emptyCell);
                    } else {
                        nextRow.push(emptyCell);
                    }
                    return nextRow;
                });
                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleDeleteColumn = useCallback(
        (blockIndex, colIndex) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                const maxCols = Math.max(...tableBlock.rows.map((r) => (Array.isArray(r) ? r.length : 1)), 1);
                if (maxCols <= 1) return prev; // Keep at least 1 column
                const newRows = tableBlock.rows.map((row) => {
                    const padded = Array.from({ length: maxCols }, (_, i) => row[i] || { tag: 'td', html: '' });
                    return padded.filter((_, idx) => idx !== colIndex);
                });
                tableBlock.rows = newRows;
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleDeleteTable = useCallback(
        (blockIndex) => {
            setBlocks((prev) => {
                const next = prev.filter((_, idx) => idx !== blockIndex);
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleMergeRight = useCallback(
        (blockIndex, ri, ci) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                tableBlock.rows = mergeCellRight(tableBlock.rows, ri, ci);
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleMergeDown = useCallback(
        (blockIndex, ri, ci) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                tableBlock.rows = mergeCellDown(tableBlock.rows, ri, ci);
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleSplitCell = useCallback(
        (blockIndex, ri, ci) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                tableBlock.rows = splitCell(tableBlock.rows, ri, ci);
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleToggleCellHeader = useCallback(
        (blockIndex, ri, ci) => {
            setBlocks((prev) => {
                const next = [...prev];
                const tableBlock = { ...next[blockIndex] };
                tableBlock.rows = toggleCellHeader(tableBlock.rows, ri, ci);
                next[blockIndex] = tableBlock;
                updateAndEmit(next);
                return next;
            });
        },
        [updateAndEmit]
    );

    const handleInsertEquation = () => {
        const formulaTemplate = '\n\\[ P(X) = \\frac{a}{b} \\]\n';
        const updated = (value || '') + formulaTemplate;
        lastEmittedRef.current = updated;
        onChange(updated);
    };

    const handleInsertTable = () => {
        const tableTemplate = '\n<table><tr><td>Item</td><td>Value</td></tr><tr><td>1</td><td>100</td></tr></table>\n';
        const updated = (value || '') + tableTemplate;
        lastEmittedRef.current = updated;
        onChange(updated);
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
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <polyline points="16 18 22 12 16 6" />
                            <polyline points="8 6 2 12 8 18" />
                        </svg>
                        <span>{t('annotator.rawMode', 'Raw')}</span>
                    </button>
                    <button
                        type="button"
                        className={`structured-mode-btn ${mode === 'structured' ? 'active' : ''}`}
                        onClick={() => setMode('structured')}
                        title={t('annotator.structuredMode', 'Structured visual view')}
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="3" width="18" height="18" rx="2" />
                            <line x1="3" y1="9" x2="21" y2="9" />
                            <line x1="3" y1="15" x2="21" y2="15" />
                            <line x1="9" y1="3" x2="9" y2="21" />
                        </svg>
                        <span>{t('annotator.structuredMode', 'Structured')}</span>
                    </button>
                </div>

                {/* Status indicators */}
                <div className="structured-stats-group">
                    {tableCount > 0 && (
                        <span className="structured-stat-chip table-chip">
                            {tableCount} {tableCount === 1 ? 'Table' : 'Tables'}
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
                                    onMergeRight={(ri, ci) => handleMergeRight(bi, ri, ci)}
                                    onMergeDown={(ri, ci) => handleMergeDown(bi, ri, ci)}
                                    onSplitCell={(ri, ci) => handleSplitCell(bi, ri, ci)}
                                    onToggleCellHeader={(ri, ci) => handleToggleCellHeader(bi, ri, ci)}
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
