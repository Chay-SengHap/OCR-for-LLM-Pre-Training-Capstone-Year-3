/**
 * parser.js
 *
 * Robust parsing and serialization utilities for StructuredEditor:
 *   - LaTeX math tokenization & KaTeX rendering
 *   - Isolated table extraction (preserving text without innerHTML mangling)
 *   - Round-trip fidelity preserving Khmer text, punctuation, math, and table structures
 */
import katex from 'katex';

/**
 * Matches LaTeX math expressions:
 *   - Display math: $$...$$ or \[...\]
 *   - Inline math: \(...\) or $...$ (with non-whitespace delimiters to avoid false-positive currency matches)
 */
export const MATH_TOKEN_REGEX = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?!\s)(?:\\\$|[^$\n])+?(?<!\s)\$)/g;

/**
 * Checks if a string contains HTML table markup.
 */
export const hasTableMarkup = (html) => /<table[\s>]/i.test(html || '');

/**
 * Checks if a string contains LaTeX math tokens.
 */
export const hasMathMarkup = (text) => {
    if (!text) return false;
    MATH_TOKEN_REGEX.lastIndex = 0;
    return MATH_TOKEN_REGEX.test(text);
};

/**
 * Counts total LaTeX math formulas in text.
 */
export const countMathFormulas = (text) => {
    if (!text) return 0;
    MATH_TOKEN_REGEX.lastIndex = 0;
    const matches = text.match(MATH_TOKEN_REGEX);
    return matches ? matches.length : 0;
};

/**
 * Safely renders a LaTeX formula to HTML using KaTeX.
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
 * Parses a string into segments of text and LaTeX math formulas.
 * Preserves initial content so untouched math is not reformatted on save.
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
            initialLatex: latex,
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
 * Reconstructs a string from text and math tokens.
 * Only reformats math if the formula was actually edited.
 */
export function tokensToText(tokens) {
    if (!tokens || !Array.isArray(tokens)) return '';
    return tokens
        .map((t) => {
            if (t.type === 'math') {
                if (t.raw && t.latex === t.initialLatex) {
                    return t.raw;
                }
                if (t.delimOpen === '$') {
                    return `$${t.latex}$`;
                }
                if (t.delimOpen === '\\(') {
                    return `\\(${t.latex}\\)`;
                }
                return `${t.delimOpen} ${t.latex} ${t.delimClose}`;
            }
            return t.content ?? '';
        })
        .join('');
}

/**
 * Parses raw OCR content into blocks:
 *   [
 *     { type: 'text',  content: '...' },
 *     { type: 'table', rows: [[{ tag: 'td', html: '...' }, ...], ...] }
 *   ]
 *
 * NOTE: Non-table text is NOT passed through innerHTML, preserving literal '<', '>', '&'
 * and raw formatting without browser entity conversion.
 */
export function parseHtmlToBlocks(html) {
    if (!html) return [{ type: 'text', content: '' }];

    const blocks = [];
    const tableRegex = /<table[\s>][\s\S]*?<\/table>/gi;
    let lastIndex = 0;
    let match;

    while ((match = tableRegex.exec(html)) !== null) {
        const textBefore = html.slice(lastIndex, match.index);
        if (textBefore) {
            blocks.push({ type: 'text', content: textBefore });
        }

        const tableHtml = match[0];
        try {
            const doc = new DOMParser().parseFromString(tableHtml, 'text/html');
            const tableEl = doc.querySelector('table');

            if (tableEl) {
                const rows = [];
                for (const tr of tableEl.querySelectorAll('tr')) {
                    const cells = [];
                    for (const cell of tr.querySelectorAll('td, th')) {
                        cells.push({
                            tag: cell.tagName.toLowerCase(),
                            html: cell.innerHTML,
                            colspan: cell.getAttribute('colspan') ? parseInt(cell.getAttribute('colspan'), 10) : undefined,
                            rowspan: cell.getAttribute('rowspan') ? parseInt(cell.getAttribute('rowspan'), 10) : undefined,
                            className: cell.className || undefined,
                        });
                    }
                    if (cells.length > 0) rows.push(cells);
                }
                blocks.push({ type: 'table', rows });
            } else {
                blocks.push({ type: 'text', content: tableHtml });
            }
        } catch {
            blocks.push({ type: 'text', content: tableHtml });
        }

        lastIndex = tableRegex.lastIndex;
    }

    if (lastIndex < html.length) {
        const trailingText = html.slice(lastIndex);
        if (trailingText) {
            blocks.push({ type: 'text', content: trailingText });
        }
    }

    if (blocks.length === 0) {
        blocks.push({ type: 'text', content: html });
    }

    return blocks;
}

/**
 * Computes the true visual column count, per-row trailing gap count,
 * and positional coordinate maps for tables with colspan and/or rowspan.
 */
export function computeTableGrid(rows = []) {
    if (!rows || rows.length === 0) {
        return {
            maxCols: 1,
            rowTrailingGaps: [],
            cellPositions: new Map(),
            gridToCell: new Map(),
        };
    }

    const occupied = new Set();
    const cellPositions = new Map();
    const gridToCell = new Map();
    const rowEndCols = [];
    let maxCols = 1;

    rows.forEach((cells, ri) => {
        let ciCol = 0;
        const rowCells = Array.isArray(cells) ? cells : [];

        rowCells.forEach((cell, ci) => {
            while (occupied.has(`${ri},${ciCol}`)) {
                ciCol += 1;
            }
            const colspan = typeof cell === 'object' && cell?.colspan > 1 ? parseInt(cell.colspan, 10) : 1;
            const rowspan = typeof cell === 'object' && cell?.rowspan > 1 ? parseInt(cell.rowspan, 10) : 1;

            const posInfo = { ri, ci, gridRow: ri, gridCol: ciCol, colspan, rowspan };
            cellPositions.set(`${ri}-${ci}`, posInfo);

            for (let dr = 0; dr < rowspan; dr += 1) {
                for (let dc = 0; dc < colspan; dc += 1) {
                    const gKey = `${ri + dr},${ciCol + dc}`;
                    occupied.add(gKey);
                    gridToCell.set(gKey, { ri, ci, isOrigin: dr === 0 && dc === 0 });
                }
            }

            ciCol += colspan;
        });

        // Account for any trailing columns occupied by previous rowspans
        let endCol = ciCol;
        while (occupied.has(`${ri},${endCol}`)) {
            endCol += 1;
        }

        rowEndCols[ri] = endCol;
        if (endCol > maxCols) {
            maxCols = endCol;
        }
    });

    const rowTrailingGaps = rowEndCols.map((endCol) => Math.max(0, maxCols - endCol));
    return { maxCols, rowTrailingGaps, cellPositions, gridToCell };
}

/**
 * Checks whether the cell at (ri, ci) can be merged with its visual right neighbor.
 */
export function canMergeCellRight(rows, ri, ci, precomputedGrid) {
    const grid = precomputedGrid || computeTableGrid(rows);
    const pos = grid.cellPositions.get(`${ri}-${ci}`);
    if (!pos) return false;

    const rightTarget = grid.gridToCell.get(`${pos.gridRow},${pos.gridCol + pos.colspan}`);
    if (!rightTarget || !rightTarget.isOrigin || rightTarget.ri !== ri) return false;

    const rightPos = grid.cellPositions.get(`${rightTarget.ri}-${rightTarget.ci}`);
    return rightPos && rightPos.rowspan === pos.rowspan;
}

/**
 * Merges cell at (ri, ci) with its immediate right neighbor.
 */
export function mergeCellRight(rows, ri, ci) {
    const grid = computeTableGrid(rows);
    if (!canMergeCellRight(rows, ri, ci, grid)) return rows;

    const pos = grid.cellPositions.get(`${ri}-${ci}`);
    const rightTarget = grid.gridToCell.get(`${pos.gridRow},${pos.gridCol + pos.colspan}`);
    const rightPos = grid.cellPositions.get(`${rightTarget.ri}-${rightTarget.ci}`);

    const newRows = rows.map((r) =>
        r.map((c) => (typeof c === 'object' && c !== null ? { ...c } : { tag: 'td', html: c || '' }))
    );

    const curr = newRows[ri][ci];
    const right = newRows[rightTarget.ri][rightTarget.ci];

    const h1 = (curr.html || '').trim();
    const h2 = (right.html || '').trim();
    curr.html = h1 && h2 ? `${h1}<br>${h2}` : h1 || h2 || '';
    curr.colspan = pos.colspan + rightPos.colspan;

    newRows[rightTarget.ri].splice(rightTarget.ci, 1);
    return newRows;
}

/**
 * Checks whether the cell at (ri, ci) can be merged with its visual bottom neighbor.
 */
export function canMergeCellDown(rows, ri, ci, precomputedGrid) {
    const grid = precomputedGrid || computeTableGrid(rows);
    const pos = grid.cellPositions.get(`${ri}-${ci}`);
    if (!pos) return false;

    const belowTarget = grid.gridToCell.get(`${pos.gridRow + pos.rowspan},${pos.gridCol}`);
    if (!belowTarget || !belowTarget.isOrigin) return false;

    const belowPos = grid.cellPositions.get(`${belowTarget.ri}-${belowTarget.ci}`);
    return belowPos && belowPos.gridCol === pos.gridCol && belowPos.colspan === pos.colspan;
}

/**
 * Merges cell at (ri, ci) with its visual bottom neighbor.
 */
export function mergeCellDown(rows, ri, ci) {
    const grid = computeTableGrid(rows);
    if (!canMergeCellDown(rows, ri, ci, grid)) return rows;

    const pos = grid.cellPositions.get(`${ri}-${ci}`);
    const belowTarget = grid.gridToCell.get(`${pos.gridRow + pos.rowspan},${pos.gridCol}`);
    const belowPos = grid.cellPositions.get(`${belowTarget.ri}-${belowTarget.ci}`);

    const newRows = rows.map((r) =>
        r.map((c) => (typeof c === 'object' && c !== null ? { ...c } : { tag: 'td', html: c || '' }))
    );

    const curr = newRows[ri][ci];
    const below = newRows[belowTarget.ri][belowTarget.ci];

    const h1 = (curr.html || '').trim();
    const h2 = (below.html || '').trim();
    curr.html = h1 && h2 ? `${h1}<br>${h2}` : h1 || h2 || '';
    curr.rowspan = pos.rowspan + belowPos.rowspan;

    newRows[belowTarget.ri].splice(belowTarget.ci, 1);
    return newRows;
}

/**
 * Checks whether the cell at (ri, ci) can be split (unmerged).
 */
export function canSplitCell(rows, ri, ci) {
    const cell = rows[ri]?.[ci];
    if (!cell || typeof cell !== 'object') return false;
    return (cell.colspan && cell.colspan > 1) || (cell.rowspan && cell.rowspan > 1);
}

/**
 * Splits (unmerges) a cell that has colspan > 1 or rowspan > 1, restoring 1x1 cells.
 */
export function splitCell(rows, ri, ci) {
    if (!canSplitCell(rows, ri, ci)) return rows;

    const grid = computeTableGrid(rows);
    const pos = grid.cellPositions.get(`${ri}-${ci}`);
    if (!pos) return rows;

    const newRows = rows.map((r) =>
        r.map((c) => (typeof c === 'object' && c !== null ? { ...c } : { tag: 'td', html: c || '' }))
    );

    const curr = newRows[ri][ci];
    const oldColspan = pos.colspan;
    const oldRowspan = pos.rowspan;

    delete curr.colspan;
    delete curr.rowspan;

    // 1. Insert empty cells on the same row ri after ci
    if (oldColspan > 1) {
        const extraSameRow = Array.from({ length: oldColspan - 1 }, () => ({
            tag: curr.tag || 'td',
            html: '',
        }));
        newRows[ri].splice(ci + 1, 0, ...extraSameRow);
    }

    // 2. Insert empty cells on subsequent rows ri + 1 .. ri + oldRowspan - 1
    if (oldRowspan > 1) {
        for (let rOffset = 1; rOffset < oldRowspan; rOffset += 1) {
            const targetRow = ri + rOffset;
            if (targetRow < newRows.length) {
                // Find where in newRows[targetRow] visual gridCol sits
                let insertIdx = newRows[targetRow].length;
                for (let otherCi = 0; otherCi < rows[targetRow].length; otherCi += 1) {
                    const otherPos = grid.cellPositions.get(`${targetRow}-${otherCi}`);
                    if (otherPos && otherPos.gridCol >= pos.gridCol) {
                        insertIdx = otherCi;
                        break;
                    }
                }
                const extraSubRow = Array.from({ length: oldColspan }, () => ({
                    tag: curr.tag || 'td',
                    html: '',
                }));
                newRows[targetRow].splice(insertIdx, 0, ...extraSubRow);
            }
        }
    }

    return newRows;
}

/**
 * Toggles a cell tag between 'td' and 'th'.
 */
export function toggleCellHeader(rows, ri, ci) {
    if (!rows[ri] || !rows[ri][ci]) return rows;
    const newRows = rows.map((r) =>
        r.map((c) => (typeof c === 'object' && c !== null ? { ...c } : { tag: 'td', html: c || '' }))
    );

    const curr = newRows[ri][ci];
    curr.tag = curr.tag === 'th' ? 'td' : 'th';
    return newRows;
}

/**
 * Serializes block structure back to raw OCR HTML string.
 * Accurately outputs <th>, <td>, colspan, and rowspan.
 */
export function blocksToHtml(blocks) {
    if (!blocks || !Array.isArray(blocks)) return '';
    return blocks
        .map((block) => {
            if (block.type === 'text') {
                return block.content;
            }
            if (block.type === 'table') {
                const rowsHtml = block.rows
                    .map((cells) => {
                        const tds = cells
                            .map((cell) => {
                                if (typeof cell === 'string') {
                                    return `<td>${cell}</td>`;
                                }
                                const tag = cell.tag || 'td';
                                const attrs = [];
                                if (cell.colspan && cell.colspan > 1) attrs.push(`colspan="${cell.colspan}"`);
                                if (cell.rowspan && cell.rowspan > 1) attrs.push(`rowspan="${cell.rowspan}"`);
                                if (cell.className) attrs.push(`class="${cell.className}"`);
                                const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
                                return `<${tag}${attrStr}>${cell.html ?? ''}</${tag}>`;
                            })
                            .join('');
                        return `<tr>${tds}</tr>`;
                    })
                    .join('');
                return `<table>${rowsHtml}</table>`;
            }
            return '';
        })
        .join('');
}
