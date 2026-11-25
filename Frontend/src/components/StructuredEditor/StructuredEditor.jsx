import { useState, useRef, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import TiptapToolbar from './TiptapToolbar';
import { MathNode } from './MathNode';
import {
    ocrToTiptapHtml,
    tiptapHtmlToOcr,
    countMathFormulas,
    countTables,
    hasMathMarkup,
    hasTableMarkup,
} from './serializer';
import './StructuredEditor.css';

/**
 * Dual-mode OCR editor backed by Tiptap (100% client-side):
 * - "raw": plain textarea showing raw OCR text, HTML tables, and LaTeX
 * - "structured": Tiptap visual editor with native multi-cell selection,
 *   merge/split, row/col operations, and undo/redo
 */
const StructuredEditor = ({
    value = '',
    onChange,
    fontSize = 15,
    placeholder = '',
    readOnly = false,
    editorRef,
}) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState('structured');

    // Tracks the last OCR string synchronized between React props and Tiptap
    // to prevent redundant setContent calls or cursor jumps while typing.
    const lastEmittedRef = useRef(value || '');

    const tiptapEditorRef = useRef(null);

    const onChangeRef = useRef(onChange);
    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    const tableCount = useMemo(() => countTables(value), [value]);
    const mathCount = useMemo(() => countMathFormulas(value), [value]);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: false,
                blockquote: false,
                codeBlock: false,
                bulletList: false,
                orderedList: false,
                horizontalRule: false,
                bold: false,
                italic: false,
                strike: false,
                code: false,
                link: false,
                underline: false,
                listItem: false,
                listKeymap: false,
            }),
            Table.configure({
                resizable: false,
            }),
            TableRow,
            TableHeader,
            TableCell,
            MathNode,
        ],
        content: ocrToTiptapHtml(value),
        editable: !readOnly,
        enableInputRules: false,
        enablePasteRules: false,
        editorProps: {
            handlePaste: (view, event) => {
                const text = event.clipboardData?.getData('text/plain');
                if (!text) return false;
                if (!hasMathMarkup(text) && !hasTableMarkup(text)) {
                    return false;
                }
                event.preventDefault();
                const html = ocrToTiptapHtml(text);
                tiptapEditorRef.current?.commands.insertContent(html);
                return true;
            },
        },
        onCreate: ({ editor: createdEditor }) => {
            tiptapEditorRef.current = createdEditor;
        },
        onUpdate: ({ editor: currentEditor }) => {
            const serialized = tiptapHtmlToOcr(currentEditor.getHTML());
            if (serialized !== lastEmittedRef.current) {
                lastEmittedRef.current = serialized;
                onChangeRef.current?.(serialized);
            }
        },
    });

    // Keep Tiptap in sync when `value` changes externally (item switch, reset, or Raw edits).
    useEffect(() => {
        if (!editor || mode !== 'structured') return;
        const normalizedValue = value || '';
        if (normalizedValue !== lastEmittedRef.current) {
            lastEmittedRef.current = normalizedValue;
            editor.commands.setContent(ocrToTiptapHtml(normalizedValue), {
                emitUpdate: false,
            });
        }
    }, [editor, value, mode]);

    // Sync editable state if readOnly prop toggles dynamically.
    useEffect(() => {
        if (editor) {
            editor.setEditable(!readOnly);
        }
    }, [editor, readOnly]);

    const handleModeChange = (nextMode) => {
        if (nextMode === mode) return;
        if (nextMode === 'structured') {
            // Force external value sync into Tiptap in case Raw mode edited the string.
            lastEmittedRef.current = null;
        }
        setMode(nextMode);
    };

    const handleStructuredKeyDown = (e) => {
        // Prevent Annotator/Reviewer global plain ArrowLeft/ArrowRight item navigation
        // while still allowing Alt+ArrowLeft / Alt+ArrowRight and Ctrl+S to bubble.
        if (!e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            e.stopPropagation();
        }
    };

    return (
        <div className="structured-editor-root">
            {/* Mode toggle & document status strip */}
            <div className="structured-mode-strip">
                <div className="structured-mode-btn-group">
                    <button
                        type="button"
                        className={`structured-mode-btn ${mode === 'raw' ? 'active' : ''}`}
                        onClick={() => handleModeChange('raw')}
                        title={t('annotator.rawMode', 'Raw text & code view')}
                    >
                        <span>{t('annotator.rawMode', 'Raw')}</span>
                    </button>
                    <button
                        type="button"
                        className={`structured-mode-btn ${mode === 'structured' ? 'active' : ''}`}
                        onClick={() => handleModeChange('structured')}
                        title={t('annotator.structuredMode', 'Structured visual view')}
                    >
                        <span>{t('annotator.structuredMode', 'Structured')}</span>
                    </button>
                </div>

                <div className="structured-stats-group">
                    {tableCount > 0 && (
                        <span className="structured-stat-chip table-chip">
                            {tableCount} {tableCount === 1 ? 'Table' : 'Tables'}
                        </span>
                    )}
                    {mathCount > 0 && (
                        <span className="structured-stat-chip math-chip">
                            {mathCount} {mathCount === 1 ? 'Formula' : 'Formulas'}
                        </span>
                    )}
                    {tableCount === 0 && mathCount === 0 && mode === 'structured' && (
                        <span className="structured-no-table-hint">
                            Plain text (no tables or math formulas)
                        </span>
                    )}
                </div>
            </div>

            {/* Raw textarea mode */}
            {mode === 'raw' && (
                <textarea
                    ref={editorRef}
                    className="text-editor"
                    style={{ fontSize: `${fontSize}px` }}
                    value={value}
                    onChange={(e) => onChange?.(e.target.value)}
                    spellCheck={false}
                    placeholder={placeholder}
                    readOnly={readOnly}
                />
            )}

            {/* Structured Tiptap mode */}
            {mode === 'structured' && (
                <>
                    <TiptapToolbar editor={editor} readOnly={readOnly} />
                    <div
                        className="structured-view tiptap-structured-view"
                        style={{ fontSize: `${fontSize}px` }}
                        onKeyDown={handleStructuredKeyDown}
                    >
                        <EditorContent editor={editor} className="tiptap-editor-content" />
                    </div>
                </>
            )}
        </div>
    );
};

export default StructuredEditor;
