import { useRef, useCallback, useEffect } from 'react';

/**
 * Auto-resizing textarea that dynamically grows with its content height.
 */
export const AutoResizingTextarea = ({
    value,
    onChange,
    placeholder,
    style,
    className,
    readOnly,
    ...props
}) => {
    const textareaRef = useRef(null);

    const adjustHeight = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.max(el.scrollHeight, 28)}px`;
    }, []);

    useEffect(() => {
        adjustHeight();
    }, [value, adjustHeight]);

    return (
        <textarea
            ref={textareaRef}
            value={value ?? ''}
            onChange={(e) => {
                onChange(e.target.value);
                adjustHeight();
            }}
            placeholder={placeholder}
            className={className}
            style={{
                resize: 'none',
                overflow: 'hidden',
                ...style,
            }}
            readOnly={readOnly}
            spellCheck={false}
            rows={1}
            {...props}
        />
    );
};

export default AutoResizingTextarea;
