import { useState, useMemo } from 'react';
import AutoResizingTextarea from './AutoResizingTextarea.jsx';
import EditableMathBlock from './EditableMathBlock.jsx';
import { parseTextWithMath, tokensToText } from './parser.js';

/**
 * Editable text block that parses and displays both Khmer/plain text and LaTeX math formulas.
 */
export const EditableTextBlock = ({
    content = '',
    onChange,
    fontSize,
    readOnly,
    blockIndex,
}) => {
    const [viewMode, setViewMode] = useState('visual'); // 'visual' | 'source'

    const tokens = useMemo(() => parseTextWithMath(content), [content]);

    const handleTokenTextChange = (tokenIndex, newText) => {
        const next = [...tokens];
        next[tokenIndex] = { ...next[tokenIndex], content: newText };
        onChange(tokensToText(next));
    };

    const handleTokenMathChange = (tokenIndex, newLatex) => {
        const next = [...tokens];
        next[tokenIndex] = { ...next[tokenIndex], latex: newLatex };
        onChange(tokensToText(next));
    };

    const handleAddEquation = () => {
        const formulaTemplate = '\n\\[ P(X) = \\frac{a}{b} \\]\n';
        onChange((content || '') + formulaTemplate);
    };

    // Source mode: raw full-block textarea
    if (viewMode === 'source') {
        return (
            <div className="structured-text-segment-container">
                <div className="structured-block-header">
                    <span className="structured-block-title">Text & Math Block (Source)</span>
                    <button
                        type="button"
                        className="structured-view-toggle-btn"
                        onClick={() => setViewMode('visual')}
                    >
                        Switch to Visual Math
                    </button>
                </div>
                <AutoResizingTextarea
                    value={content}
                    onChange={onChange}
                    className="structured-plain-textarea"
                    style={{ fontSize: `${fontSize}px` }}
                    readOnly={readOnly}
                    placeholder="Enter text or LaTeX math..."
                />
            </div>
        );
    }

    let mathCounter = 0;

    return (
        <div className="structured-text-segment-container">
            {tokens.length > 1 && (
                <div className="structured-block-header">
                    <span className="structured-block-title">
                        Text & Equations ({tokens.filter((t) => t.type === 'math').length} formula{tokens.filter((t) => t.type === 'math').length === 1 ? '' : 's'})
                    </span>
                    <button
                        type="button"
                        className="structured-view-toggle-btn"
                        onClick={() => setViewMode('source')}
                        title="Edit entire block as raw text"
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="16 18 22 12 16 6" />
                            <polyline points="8 6 2 12 8 18" />
                        </svg>
                        <span>Edit Raw Text</span>
                    </button>
                </div>
            )}

            <div className="structured-tokens-flow">
                {tokens.map((token, ti) => {
                    if (token.type === 'math') {
                        const mIndex = mathCounter++;
                        return (
                            <EditableMathBlock
                                key={`math-${blockIndex}-${ti}`}
                                latex={token.latex}
                                delimOpen={token.delimOpen}
                                delimClose={token.delimClose}
                                isDisplay={token.isDisplay}
                                onChange={(val) => handleTokenMathChange(ti, val)}
                                fontSize={fontSize}
                                readOnly={readOnly}
                                index={mIndex}
                            />
                        );
                    }

                    // Keep text segment textarea mounted even if content is cleared so cursor is not lost
                    return (
                        <div key={`txt-${blockIndex}-${ti}`} className="structured-text-segment-box">
                            <AutoResizingTextarea
                                value={token.content}
                                onChange={(val) => handleTokenTextChange(ti, val)}
                                className="structured-text-segment-input"
                                style={{ fontSize: `${fontSize}px` }}
                                readOnly={readOnly}
                                placeholder="Text paragraph..."
                            />
                        </div>
                    );
                })}
            </div>

            {!readOnly && (
                <div className="structured-block-footer">
                    <button
                        type="button"
                        className="structured-add-equation-btn"
                        onClick={handleAddEquation}
                        title="Add a new LaTeX equation formula"
                    >
                        <span className="add-plus-icon">+</span>
                        <span>Add Math Equation</span>
                    </button>
                </div>
            )}
        </div>
    );
};

export default EditableTextBlock;
