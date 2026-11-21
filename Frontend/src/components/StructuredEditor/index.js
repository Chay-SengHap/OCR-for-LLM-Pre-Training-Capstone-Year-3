/**
 * StructuredEditor module barrel export.
 * Re-exports StructuredEditor as default and named export,
 * along with all math and table parser utilities.
 */
import StructuredEditor from './StructuredEditor.jsx';

export { StructuredEditor };
export default StructuredEditor;

export {
    MATH_TOKEN_REGEX,
    hasTableMarkup,
    hasMathMarkup,
    countMathFormulas,
    safeRenderLatex,
    renderHtmlWithMath,
    parseTextWithMath,
    tokensToText,
    parseHtmlToBlocks,
    blocksToHtml,
    computeTableGrid,
    canMergeCellRight,
    mergeCellRight,
    canMergeCellDown,
    mergeCellDown,
    canSplitCell,
    splitCell,
    toggleCellHeader,
} from './parser.js';
