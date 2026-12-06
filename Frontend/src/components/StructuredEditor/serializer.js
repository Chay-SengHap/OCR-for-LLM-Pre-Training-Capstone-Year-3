/**
 * serializer.js
 *
 * Pure bidirectional conversion utilities between OCR ground-truth strings
 * (plain text + LaTeX math delimiters + HTML <table> blocks) and Tiptap HTML.
 *
 * Designed specifically for clean LLM pre-training data:
 * - Preserves Khmer and other UTF-8 characters without HTML entity escaping.
 * - Keeps LaTeX delimiters (\[...\], \(...\), $$...$$, $...$) untouched.
 * - Converts math tokens into <span data-type="ocr-math"> nodes in both plain text
 *   and inside HTML table cells so equations render via KaTeX and edit visually.
 * - Strips ProseMirror's internal <p> wrappers inside table cells on export,
 *   using clean <br> tags for multi-line cell content.
 */

import DOMPurify from 'dompurify';

export const MATH_TOKEN_REGEX = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:\\\$|[^$\n])+\$)/g;

const TABLE_TAG_SPLIT_REGEX = /(<\/?(?:table|thead|tbody|tfoot|tr|td|th|br)\b[^>]*>)/gi;
const TABLE_BOUNDARY_REGEX = /(<table\b[^>]*>|<\/table>)/gi;

/**
 * Splits an OCR string into alternating plain-text and top-level <table>...</table> segments.
 * Uses tag-depth tracking so nested <table> elements inside <td>/<th> are kept intact.
 */
function splitTopLevelTables(input) {
    const str = String(input ?? '');
    const segments = [];
    let depth = 0;
    let cursor = 0;
    let tableStart = -1;
    let match;

    TABLE_BOUNDARY_REGEX.lastIndex = 0;
    while ((match = TABLE_BOUNDARY_REGEX.exec(str)) !== null) {
        const token = match[0];
        const isClosing = token.startsWith('</');

        if (!isClosing) {
            if (depth === 0) {
                if (match.index > cursor) {
                    segments.push({ type: 'text', content: str.slice(cursor, match.index) });
                }
                tableStart = match.index;
            }
            depth += 1;
        } else if (depth > 0) {
            depth -= 1;
            if (depth === 0 && tableStart !== -1) {
                const tableEnd = TABLE_BOUNDARY_REGEX.lastIndex;
                segments.push({ type: 'table', content: str.slice(tableStart, tableEnd) });
                cursor = tableEnd;
                tableStart = -1;
            }
        }
    }

    // Handle any trailing text (or unclosed <table> gracefully as text)
    const tailStart = depth > 0 && tableStart !== -1 ? tableStart : cursor;
    if (tailStart < str.length) {
        segments.push({ type: 'text', content: str.slice(tailStart) });
    }

    return segments;
}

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

export const countTables = (text) => {
    if (!text) return 0;
    const matches = text.match(/<table[\s>]/gi);
    return matches ? matches.length : 0;
};

/**
 * Escapes only the minimal HTML characters (&, <, >) so plain text and
 * LaTeX inequalities like \[ x < y \] pass through HTML DOM parsing safely.
 */
export const escapeHtmlText = (str) =>
    String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

/**
 * Escapes HTML attribute values safely while keeping UTF-8 characters intact.
 */
export const escapeAttr = (str) =>
    String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r?\n/g, '&#10;');

/**
 * Decodes basic HTML entities back to literal characters (used when reading
 * math expressions embedded inside HTML <td>/<th> markup).
 */
export const decodeBasicHtmlEntities = (str) =>
    String(str ?? '')
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');

/**
 * Parses a matched LaTeX token into its delimiters and trimmed body.
 */
export function parseMathMatch(fullMatch) {
    if (fullMatch.startsWith('$$') && fullMatch.endsWith('$$')) {
        return {
            delimOpen: '$$',
            delimClose: '$$',
            latex: fullMatch.slice(2, -2).trim(),
        };
    }
    if (fullMatch.startsWith('\\[') && fullMatch.endsWith('\\]')) {
        return {
            delimOpen: '\\[',
            delimClose: '\\]',
            latex: fullMatch.slice(2, -2).trim(),
        };
    }
    if (fullMatch.startsWith('\\(') && fullMatch.endsWith('\\)')) {
        return {
            delimOpen: '\\(',
            delimClose: '\\)',
            latex: fullMatch.slice(2, -2).trim(),
        };
    }
    return {
        delimOpen: '$',
        delimClose: '$',
        latex: fullMatch.slice(1, -1).trim(),
    };
}

/**
 * Formats a math node back to raw OCR text with its original delimiters.
 */
export function formatMathOcr(latex, delimOpen = '\\[', delimClose = '\\]') {
    const trimmed = String(latex ?? '').trim();
    if (!trimmed) {
        return `${delimOpen}${delimClose}`;
    }
    if (delimOpen === '$') {
        return `$${trimmed}$`;
    }
    return `${delimOpen} ${trimmed} ${delimClose}`;
}

/**
 * Replaces LaTeX tokens inside a text segment with <span data-type="ocr-math"> nodes.
 */
function replaceMathWithNodes(text, { escapePlain, decodeEntities }) {
    if (!text) return '';

    let out = '';
    let lastIndex = 0;
    let match;

    MATH_TOKEN_REGEX.lastIndex = 0;

    while ((match = MATH_TOKEN_REGEX.exec(text)) !== null) {
        const matchStart = match.index;
        const matchEnd = MATH_TOKEN_REGEX.lastIndex;

        if (matchStart > lastIndex) {
            const plainPart = text.slice(lastIndex, matchStart);
            out += escapePlain ? escapeHtmlText(plainPart) : plainPart;
        }

        const parsed = parseMathMatch(match[0]);
        const latex = decodeEntities ? decodeBasicHtmlEntities(parsed.latex) : parsed.latex;

        out += `<span data-type="ocr-math" data-latex="${escapeAttr(latex)}" data-open="${escapeAttr(parsed.delimOpen)}" data-close="${escapeAttr(parsed.delimClose)}"></span>`;
        lastIndex = matchEnd;
    }

    if (lastIndex < text.length) {
        const tail = text.slice(lastIndex);
        out += escapePlain ? escapeHtmlText(tail) : tail;
    }

    return out;
}

/**
 * Converts LaTeX tokens embedded inside an HTML <table> block into math nodes
 * without corrupting table structure tags or attributes.
 */
function injectMathNodesInTableHtml(tableHtml) {
    const cleanTableHtml =
        typeof window !== 'undefined'
            ? DOMPurify.sanitize(String(tableHtml), {
                  ALLOWED_TAGS: ['table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'br', 'span'],
                  ALLOWED_ATTR: ['colspan', 'rowspan', 'data-type', 'data-latex', 'data-open', 'data-close'],
                  ALLOW_DATA_ATTR: false,
              })
            : String(tableHtml);
    const segments = cleanTableHtml.split(TABLE_TAG_SPLIT_REGEX);
    return segments
        .map((segment, idx) => {
            if (idx % 2 === 1) {
                return segment;
            }
            return replaceMathWithNodes(segment, { escapePlain: false, decodeEntities: true });
        })
        .join('');
}

/**
 * Converts an OCR ground-truth string into Tiptap-compatible HTML.
 */
export function ocrToTiptapHtml(ocrText) {
    if (!ocrText) return '<p></p>';

    const parts = splitTopLevelTables(ocrText);
    const htmlChunks = [];

    for (let i = 0; i < parts.length; i += 1) {
        const { type, content: part } = parts[i];
        const isTable = type === 'table';

        if (isTable) {
            htmlChunks.push(injectMathNodesInTableHtml(part));
            continue;
        }

        if (part.length === 0) {
            continue;
        }

        const prevWasTable = i > 0 && parts[i - 1].type === 'table';
        const nextIsTable = i < parts.length - 1 && parts[i + 1].type === 'table';
        let text = part;

        // Strip a single newline adjacent to a table block because top-level blocks
        // already join with '\n' on export. Preserve any extra blank lines.
        if (prevWasTable) {
            text = text.replace(/^\r?\n/, '');
        }
        if (nextIsTable) {
            text = text.replace(/\r?\n$/, '');
        }

        // Convert multi-line math blocks (e.g. $$\n\begin{array}...\n$$) into single-line
        // <span data-type="ocr-math"> nodes BEFORE splitting plain text into <p> lines.
        const withMathNodes = replaceMathWithNodes(text, {
            escapePlain: true,
            decodeEntities: false,
        });

        const lines = withMathNodes.split(/\r?\n/);
        for (const line of lines) {
            htmlChunks.push(line ? `<p>${line}</p>` : '<p></p>');
        }
    }

    return htmlChunks.length > 0 ? htmlChunks.join('') : '<p></p>';
}

/**
 * Recursively serializes inline DOM nodes to text, optionally escaping HTML.
 */
function serializeInlineNodes(container, { escapeHtml }) {
    let result = '';

    for (const child of container.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
            const text = child.nodeValue || '';
            result += escapeHtml ? escapeHtmlText(text) : text;
        } else if (child.nodeType === Node.ELEMENT_NODE) {
            const tag = child.tagName.toLowerCase();
            if (tag === 'span' && child.getAttribute('data-type') === 'ocr-math') {
                const latex = child.getAttribute('data-latex') || '';
                const delimOpen = child.getAttribute('data-open') || '\\[';
                const delimClose = child.getAttribute('data-close') || '\\]';
                const rawMath = formatMathOcr(latex, delimOpen, delimClose);
                result += escapeHtml ? escapeHtmlText(rawMath) : rawMath;
            } else if (tag === 'br') {
                if (!child.classList.contains('ProseMirror-trailingBreak')) {
                    result += escapeHtml ? '<br>' : '\n';
                }
            } else {
                result += serializeInlineNodes(child, { escapeHtml });
            }
        }
    }

    return result;
}

/**
 * Serializes a single <td> or <th> element, stripping ProseMirror <p> wrappers
 * and joining multi-paragraph cell content with <br>.
 */
function serializeTableCell(cellEl) {
    const tag = cellEl.tagName.toLowerCase() === 'th' ? 'th' : 'td';
    const colspan = parseInt(cellEl.getAttribute('colspan') || '1', 10);
    const rowspan = parseInt(cellEl.getAttribute('rowspan') || '1', 10);

    let attrs = '';
    if (Number.isFinite(colspan) && colspan > 1) {
        attrs += ` colspan="${colspan}"`;
    }
    if (Number.isFinite(rowspan) && rowspan > 1) {
        attrs += ` rowspan="${rowspan}"`;
    }

    const blockChildren = Array.from(cellEl.children).filter((el) => {
        const childTag = el.tagName.toLowerCase();
        return (
            childTag === 'p' ||
            childTag === 'div' ||
            childTag === 'table'
        );
    });

    let innerHtml;
    if (blockChildren.length > 0) {
        const pieces = [];
        for (const block of blockChildren) {
            const childTag = block.tagName.toLowerCase();
            if (childTag === 'table') {
                pieces.push({ kind: 'table', html: serializeTable(block) });
            } else if (childTag === 'div' && block.classList.contains('tableWrapper')) {
                const nestedTable = block.querySelector('table');
                if (nestedTable) {
                    pieces.push({ kind: 'table', html: serializeTable(nestedTable) });
                } else {
                    pieces.push({ kind: 'line', html: serializeInlineNodes(block, { escapeHtml: true }) });
                }
            } else {
                pieces.push({ kind: 'line', html: serializeInlineNodes(block, { escapeHtml: true }) });
            }
        }

        if (pieces.length === 1 && pieces[0].kind === 'line' && pieces[0].html === '') {
            innerHtml = '';
        } else {
            // Join consecutive paragraph lines with <br>, while keeping nested <table> blocks clean
            innerHtml = pieces.reduce((acc, piece, idx) => {
                if (idx === 0) return piece.html;
                const prev = pieces[idx - 1];
                if (prev.kind === 'line' && piece.kind === 'line') {
                    return `${acc}<br>${piece.html}`;
                }
                return `${acc}${piece.html}`;
            }, '');
        }
    } else {
        innerHtml = serializeInlineNodes(cellEl, { escapeHtml: true });
    }

    return `<${tag}${attrs}>${innerHtml}</${tag}>`;
}

/**
 * Serializes a <table> element cleanly without colgroup/tbody/style attributes.
 */
function serializeTable(tableEl) {
    const rowElements = [];

    for (const child of tableEl.children) {
        const tag = child.tagName.toLowerCase();
        if (tag === 'tr') {
            rowElements.push(child);
        } else if (tag === 'thead' || tag === 'tbody' || tag === 'tfoot') {
            for (const subChild of child.children) {
                if (subChild.tagName.toLowerCase() === 'tr') {
                    rowElements.push(subChild);
                }
            }
        }
    }

    const rowsHtml = rowElements
        .map((tr) => {
            const cellsHtml = Array.from(tr.children)
                .filter((el) => {
                    const tag = el.tagName.toLowerCase();
                    return tag === 'td' || tag === 'th';
                })
                .map((cell) => serializeTableCell(cell))
                .join('');
            return `<tr>${cellsHtml}</tr>`;
        })
        .join('');

    return `<table>${rowsHtml}</table>`;
}

/**
 * Converts Tiptap editor HTML back to clean OCR ground-truth text.
 */
export function tiptapHtmlToOcr(html) {
    if (!html) return '';

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const blocks = [];

    for (const node of doc.body.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
            if (node.nodeValue) {
                blocks.push(node.nodeValue);
            }
            continue;
        }

        if (node.nodeType !== Node.ELEMENT_NODE) {
            continue;
        }

        const tag = node.tagName.toLowerCase();
        if (tag === 'table') {
            blocks.push(serializeTable(node));
        } else if (tag === 'div' && node.classList.contains('tableWrapper')) {
            const nestedTable = node.querySelector('table');
            if (nestedTable) {
                blocks.push(serializeTable(nestedTable));
            } else {
                blocks.push(serializeInlineNodes(node, { escapeHtml: false }));
            }
        } else {
            blocks.push(serializeInlineNodes(node, { escapeHtml: false }));
        }
    }

    return blocks.join('\n');
}
