import { useState, useRef, useEffect, useMemo } from 'react';
import { hasMathMarkup, renderHtmlWithMath } from './parser.js';

/**
 * An editable table cell with math rendering and paste sanitization.
 */
export const EditableCell = ({
    cell,
    cellCoord,
    onChange,
    onFocus,
    fontSize,
    readOnly,
    onNavigate,
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [prevCell, setPrevCell] = useState(cell);
    const ref = useRef(null);

    // Normalize cell data: can be string or object { tag, html, colspan, rowspan }
    const rawHtml = typeof cell === 'string' ? cell : cell?.html ?? '';
    const tag = (typeof cell === 'object' && cell?.tag) || 'td';
    const colspan = typeof cell === 'object' ? cell?.colspan : undefined;
    const rowspan = typeof cell === 'object' ? cell?.rowspan : undefined;

    const lastHtml = useRef(rawHtml);
    const hasMath = useMemo(() => hasMathMarkup(rawHtml), [rawHtml]);

    // Reset editing state if external content changes
    if (cell !== prevCell) {
        setPrevCell(cell);
        setIsEditing(false);
    }

    // Keep DOM updated when not actively editing
    useEffect(() => {
        if (ref.current && !isEditing && rawHtml !== lastHtml.current) {
            ref.current.innerHTML = hasMath ? renderHtmlWithMath(rawHtml) : rawHtml;
            lastHtml.current = rawHtml;
        }
    }, [rawHtml, isEditing, hasMath]);

    // Initial mount
    useEffect(() => {
        if (ref.current) {
            ref.current.innerHTML = hasMath ? renderHtmlWithMath(rawHtml) : rawHtml;
            lastHtml.current = rawHtml;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleFocus = () => {
        if (readOnly) return;
        setIsEditing(true);
        if (ref.current) {
            ref.current.innerHTML = rawHtml; // Reveal raw text / LaTeX for editing
        }
        if (onFocus) onFocus();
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

    // Sanitize pasted rich content: keep plain text/markup only
    const handlePaste = (e) => {
        e.preventDefault();
        const text = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
        if (document.queryCommandSupported('insertText')) {
            document.execCommand('insertText', false, text);
        } else {
            const selection = window.getSelection();
            if (selection && selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                range.deleteContents();
                range.insertNode(document.createTextNode(text));
            }
        }
        handleInput();
    };

    // Tab / Shift+Tab navigation and guaranteed <br> insertion on Enter
    const handleKeyDown = (e) => {
        if (e.key === 'Tab' && onNavigate) {
            e.preventDefault();
            onNavigate(e.shiftKey ? -1 : 1);
            return;
        }
        if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            if (document.queryCommandSupported('insertLineBreak')) {
                document.execCommand('insertLineBreak');
            } else {
                const selection = window.getSelection();
                if (selection && selection.rangeCount > 0) {
                    const range = selection.getRangeAt(0);
                    range.deleteContents();
                    const br = document.createElement('br');
                    range.insertNode(br);
                    range.setStartAfter(br);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);
                }
            }
            handleInput();
        }
    };

    const CellTag = tag === 'th' ? 'th' : 'td';

    return (
        <CellTag
            ref={ref}
            data-cell-coord={cellCoord}
            className={`structured-cell ${tag === 'th' ? 'is-header' : ''} ${hasMath ? 'has-math' : ''}`}
            colSpan={colspan && colspan > 1 ? colspan : undefined}
            rowSpan={rowspan && rowspan > 1 ? rowspan : undefined}
            contentEditable={!readOnly}
            suppressContentEditableWarning
            onFocus={handleFocus}
            onBlur={handleBlur}
            onInput={handleInput}
            onPaste={handlePaste}
            onKeyDown={handleKeyDown}
            style={{ fontSize: `${fontSize}px` }}
            spellCheck={false}
        />
    );
};

export default EditableCell;
