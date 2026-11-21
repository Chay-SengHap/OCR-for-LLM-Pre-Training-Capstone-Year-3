import { useState, useMemo } from 'react';
import EditableCell from './EditableCell.jsx';
import {
    computeTableGrid,
    canMergeCellRight,
    canMergeCellDown,
    canSplitCell,
} from './parser.js';

/**
 * A fully rendered, editable table block with complete row, column,
 * and cell merge/split/header management.
 */
export const EditableTableBlock = ({
    rows = [],
    onCellChange,
    onAddRow,
    onDeleteRow,
    onAddColumn,
    onDeleteColumn,
    onDeleteTable,
    onMergeRight,
    onMergeDown,
    onSplitCell,
    onToggleCellHeader,
    fontSize,
    readOnly,
}) => {
    const [selectedCell, setSelectedCell] = useState(null);

    const { maxCols, rowTrailingGaps, cellPositions, gridToCell } = useMemo(
        () => computeTableGrid(rows),
        [rows]
    );

    const selectedCellData = selectedCell !== null ? rows[selectedCell.ri]?.[selectedCell.ci] : null;
    const isCellSelected = selectedCellData !== undefined && selectedCellData !== null;

    const canRight = isCellSelected && canMergeCellRight(rows, selectedCell.ri, selectedCell.ci, { cellPositions, gridToCell });
    const canDown = isCellSelected && canMergeCellDown(rows, selectedCell.ri, selectedCell.ci, { cellPositions, gridToCell });
    const canSplit = isCellSelected && canSplitCell(rows, selectedCell.ri, selectedCell.ci);
    const isHeader = isCellSelected && typeof selectedCellData === 'object' && selectedCellData?.tag === 'th';

    const handleNavigate = (currentRow, currentCol, direction) => {
        const totalRows = rows.length;
        let nextRow = currentRow;
        let nextCol = currentCol + direction;

        if (nextCol >= (rows[nextRow]?.length || 1)) {
            nextCol = 0;
            nextRow += 1;
        } else if (nextCol < 0) {
            nextRow -= 1;
            nextCol = Math.max(0, (rows[nextRow]?.length || 1) - 1);
        }

        if (nextRow >= 0 && nextRow < totalRows) {
            const nextCell = document.querySelector(
                `[data-cell-coord="${nextRow}-${nextCol}"]`
            );
            if (nextCell) {
                nextCell.focus();
                setSelectedCell({ ri: nextRow, ci: nextCol });
            }
        }
    };

    return (
        <div className="structured-table-wrapper">
            {/* Table Header Bar with Meta & Quick Actions */}
            <div className="structured-table-badge">
                <div className="structured-table-badge-info">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <line x1="3" y1="9" x2="21" y2="9" />
                        <line x1="3" y1="15" x2="21" y2="15" />
                        <line x1="9" y1="3" x2="9" y2="21" />
                    </svg>
                    <span>Table · {rows.length} rows × {maxCols} cols</span>
                </div>

                {!readOnly && (
                    <div className="structured-table-actions">
                        {/* Cell-level Actions (when a cell is focused) */}
                        {isCellSelected && (
                            <div className="structured-cell-actions-group">
                                <button
                                    type="button"
                                    className="structured-table-btn"
                                    disabled={!canRight}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onMergeRight?.(selectedCell.ri, selectedCell.ci)}
                                    title="Merge with right cell (colspan +1)"
                                >
                                    <span>Merge Right</span>
                                </button>
                                <button
                                    type="button"
                                    className="structured-table-btn"
                                    disabled={!canDown}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onMergeDown?.(selectedCell.ri, selectedCell.ci)}
                                    title="Merge with cell below (rowspan +1)"
                                >
                                    <span>Merge Down</span>
                                </button>
                                <button
                                    type="button"
                                    className="structured-table-btn"
                                    disabled={!canSplit}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onSplitCell?.(selectedCell.ri, selectedCell.ci)}
                                    title="Split merged cell (reset span)"
                                >
                                    <span>Split</span>
                                </button>
                                <button
                                    type="button"
                                    className={`structured-table-btn ${isHeader ? 'active-header-btn' : ''}`}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onToggleCellHeader?.(selectedCell.ri, selectedCell.ci)}
                                    title={isHeader ? 'Convert to normal cell (<td>)' : 'Convert to header cell (<th>)'}
                                >
                                    <span>{isHeader ? 'Header (TH)' : 'Data (TD)'}</span>
                                </button>
                            </div>
                        )}

                        <div className="structured-table-structure-actions">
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
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                                <span>Delete</span>
                            </button>
                        </div>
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
                        {rows.map((cells, ri) => {
                            const rowCells = Array.isArray(cells) ? cells : [];
                            const trailingGaps = rowTrailingGaps[ri] || 0;
                            return (
                                <tr key={`row-${ri}`} className="structured-row">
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
                                    {rowCells.map((cellData, ci) => (
                                        <EditableCell
                                            key={`cell-${ri}-${ci}`}
                                            cell={cellData}
                                            cellCoord={`${ri}-${ci}`}
                                            onChange={(val) => onCellChange(ri, ci, val)}
                                            onFocus={() => setSelectedCell({ ri, ci })}
                                            fontSize={fontSize}
                                            readOnly={readOnly}
                                            onNavigate={(direction) => handleNavigate(ri, ci, direction)}
                                        />
                                    ))}
                                    {Array.from({ length: trailingGaps }).map((_, gi) => (
                                        <td
                                            key={`gap-${ri}-${gi}`}
                                            className="structured-cell structured-cell-gap"
                                        />
                                    ))}
                                </tr>
                            );
                        })}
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

export default EditableTableBlock;
