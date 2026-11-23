import { useEditorState } from '@tiptap/react';

const DEFAULT_TOOLBAR_STATE = {
    canUndo: false,
    canRedo: false,
    inTable: false,
    canMerge: false,
    canSplit: false,
    isHeaderCell: false,
};

/**
 * Clean, text-only toolbar for Tiptap structured editing.
 * Every button prevents mouse-down default so multi-cell drag selections
 * and cursor focus remain intact when actions are clicked.
 */
const TiptapToolbar = ({ editor, readOnly = false }) => {
    const state = useEditorState({
        editor,
        selector: (ctx) => {
            const ed = ctx.editor;
            if (!ed) return DEFAULT_TOOLBAR_STATE;

            const inTable = ed.isActive('table');
            return {
                canUndo: ed.can().undo(),
                canRedo: ed.can().redo(),
                inTable,
                canMerge: inTable && ed.can().mergeCells(),
                canSplit: inTable && ed.can().splitCell(),
                isHeaderCell: inTable && ed.isActive('tableHeader'),
            };
        },
    }) || DEFAULT_TOOLBAR_STATE;

    if (!editor || readOnly) return null;

    const keepSelection = (e) => e.preventDefault();

    const handleInsertEquation = () => {
        editor
            .chain()
            .focus()
            .insertOcrMath({
                latex: '',
                delimOpen: '\\(',
                delimClose: '\\)',
                autoOpen: true,
            })
            .run();
    };

    return (
        <div className="tiptap-toolbar" role="toolbar" aria-label="Structured Editor Actions">
            <div className="tiptap-toolbar-group">
                <button
                    type="button"
                    className="tiptap-toolbar-btn"
                    onMouseDown={keepSelection}
                    onClick={() => editor.chain().focus().undo().run()}
                    disabled={!state.canUndo}
                    title="Undo (Ctrl+Z)"
                >
                    Undo
                </button>
                <button
                    type="button"
                    className="tiptap-toolbar-btn"
                    onMouseDown={keepSelection}
                    onClick={() => editor.chain().focus().redo().run()}
                    disabled={!state.canRedo}
                    title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
                >
                    Redo
                </button>
            </div>

            <div className="tiptap-toolbar-group">
                <button
                    type="button"
                    className="tiptap-toolbar-btn"
                    onMouseDown={keepSelection}
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .insertTable({ rows: 2, cols: 2, withHeaderRow: false })
                            .run()
                    }
                    title="Insert 2x2 table at cursor"
                >
                    + Table
                </button>
                <button
                    type="button"
                    className="tiptap-toolbar-btn"
                    onMouseDown={keepSelection}
                    onClick={handleInsertEquation}
                    title="Insert LaTeX equation template"
                >
                    + Equation
                </button>
            </div>

            {state.inTable && (
                <>
                    <div className="tiptap-toolbar-group">
                        <button
                            type="button"
                            className="tiptap-toolbar-btn"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().addRowBefore().run()}
                            title="Insert row above current row"
                        >
                            + Row Above
                        </button>
                        <button
                            type="button"
                            className="tiptap-toolbar-btn"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().addRowAfter().run()}
                            title="Insert row below current row"
                        >
                            + Row Below
                        </button>
                        <button
                            type="button"
                            className="tiptap-toolbar-btn danger"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().deleteRow().run()}
                            title="Delete current row"
                        >
                            Delete Row
                        </button>
                    </div>

                    <div className="tiptap-toolbar-group">
                        <button
                            type="button"
                            className="tiptap-toolbar-btn"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().addColumnBefore().run()}
                            title="Insert column before current column"
                        >
                            + Col Left
                        </button>
                        <button
                            type="button"
                            className="tiptap-toolbar-btn"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().addColumnAfter().run()}
                            title="Insert column after current column"
                        >
                            + Col Right
                        </button>
                        <button
                            type="button"
                            className="tiptap-toolbar-btn danger"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().deleteColumn().run()}
                            title="Delete current column"
                        >
                            Delete Col
                        </button>
                    </div>

                    <div className="tiptap-toolbar-group">
                        <button
                            type="button"
                            className="tiptap-toolbar-btn"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().mergeCells().run()}
                            disabled={!state.canMerge}
                            title="Drag across multiple cells, then click Merge"
                        >
                            Merge
                        </button>
                        <button
                            type="button"
                            className="tiptap-toolbar-btn"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().splitCell().run()}
                            disabled={!state.canSplit}
                            title="Split merged cell back into 1x1 cells"
                        >
                            Split
                        </button>
                        <button
                            type="button"
                            className={`tiptap-toolbar-btn ${state.isHeaderCell ? 'active' : ''}`}
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().toggleHeaderCell().run()}
                            title="Toggle between table header (<th>) and data (<td>)"
                        >
                            {state.isHeaderCell ? 'Header (TH)' : 'Toggle Header'}
                        </button>
                    </div>

                    <div className="tiptap-toolbar-group">
                        <button
                            type="button"
                            className="tiptap-toolbar-btn danger"
                            onMouseDown={keepSelection}
                            onClick={() => editor.chain().focus().deleteTable().run()}
                            title="Delete entire table"
                        >
                            Delete Table
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

export default TiptapToolbar;
