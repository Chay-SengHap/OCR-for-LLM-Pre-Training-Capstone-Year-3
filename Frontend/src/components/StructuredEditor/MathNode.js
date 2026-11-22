import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import MathNodeView from './MathNodeView';

/**
 * Custom inline atomic Tiptap node for OCR LaTeX equations.
 * Preserves the exact original delimiters (\[...\], \(...\), $$...$$, $...$)
 * and renders via KaTeX at rest with a floating MathLive editor on click.
 */
export const MathNode = Node.create({
    name: 'ocrMath',
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,

    addAttributes() {
        return {
            latex: {
                default: '',
                parseHTML: (element) => element.getAttribute('data-latex') || '',
                renderHTML: (attributes) => ({ 'data-latex': attributes.latex || '' }),
            },
            delimOpen: {
                default: '\\(',
                parseHTML: (element) => element.getAttribute('data-open') || '\\(',
                renderHTML: (attributes) => ({ 'data-open': attributes.delimOpen || '\\(' }),
            },
            delimClose: {
                default: '\\)',
                parseHTML: (element) => element.getAttribute('data-close') || '\\)',
                renderHTML: (attributes) => ({ 'data-close': attributes.delimClose || '\\)' }),
            },
            autoOpen: {
                default: false,
                parseHTML: () => false,
                renderHTML: () => ({}),
            },
        };
    },

    parseHTML() {
        return [{ tag: 'span[data-type="ocr-math"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['span', mergeAttributes({ 'data-type': 'ocr-math' }, HTMLAttributes)];
    },

    addNodeView() {
        return ReactNodeViewRenderer(MathNodeView);
    },

    addCommands() {
        return {
            insertOcrMath:
                (attrs) =>
                ({ commands }) =>
                    commands.insertContent({
                        type: this.name,
                        attrs,
                    }),
        };
    },
});
