import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactSelect from 'react-select';

/** Flatten React children (including nested fragments/expressions) to plain text. */
function toText(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(toText).join('');
    if (React.isValidElement(node)) return toText(node.props.children);
    return '';
}

/** Turn native <option> children into react-select options, keeping the original value type. */
function childrenToOptions(children) {
    return React.Children.toArray(children)
        .filter((child) => React.isValidElement(child) && child.type === 'option')
        .map((child) => {
            const label = toText(child.props.children);
            const raw = child.props.value;
            return { value: raw === undefined ? label : raw, label };
        });
}

/**
 * A react-select drop-in replacement for the native <select>.
 *
 * It accepts the SAME props as a native select (value, onChange(e), name, id,
 * children <option>, disabled, aria-*). A hidden native <select> mirrors the
 * value so legacy code that reads `document.querySelector('#id').value`, sets
 * `option.selected = true`, or calls `form.reset()` keeps working unchanged.
 */
export default function LibrarySelect({
    value,
    defaultValue,
    onChange,
    children,
    options: providedOptions,
    name,
    id,
    className,
    disabled,
    placeholder,
    isClearable,
    isSearchable,
    'aria-label': ariaLabel,
    'aria-invalid': ariaInvalid,
    onBlur,
    ...rest
}) {
    const options = useMemo(() => providedOptions || childrenToOptions(children), [providedOptions, children]);
    const isControlled = value !== undefined;

    const firstValue = options.length ? options[0].value : '';
    const initial = isControlled
        ? value
        : defaultValue !== undefined
            ? defaultValue
            : firstValue;

    const [internalValue, setInternalValue] = useState(initial);
    const [touched, setTouched] = useState(false);
    const currentValue = isControlled ? value : internalValue;
    const hiddenRef = useRef(null);
    const currentRef = useRef(currentValue);
    currentRef.current = currentValue;

    // Native uncontrolled selects auto-select their first option once options
    // arrive (e.g. async-loaded employee lists). Mirror that behaviour until
    // the user (or legacy DOM code) explicitly picks something.
    useEffect(() => {
        if (isControlled || touched || defaultValue !== undefined || !options.length) return;
        const first = options[0].value;
        if (String(internalValue) !== String(first)) setInternalValue(first);
    }, [options, isControlled, touched, defaultValue, internalValue]);

    // Find the option matching the current value (compare as string, keep original type).
    const selectedOption = useMemo(
        () => options.find((option) => String(option.value) === String(currentValue)) || null,
        [options, currentValue],
    );

    // Keep the hidden mirror select in sync WITHOUT React controlling it, so
    // imperative writes from legacy code (option.selected = true) are not undone.
    useEffect(() => {
        const el = hiddenRef.current;
        if (!el) return;
        const next = currentValue === undefined || currentValue === null ? '' : String(currentValue);
        if (el.value !== next) el.value = next;
    }, [currentValue]);

    // Detect imperative `option.selected = true` / form.reset() on the mirror.
    useEffect(() => {
        const el = hiddenRef.current;
        if (!el) return undefined;

        const syncFromMirror = () => {
            const next = el.value;
            if (next === String(currentRef.current ?? '')) return;
            currentRef.current = next;
            setTouched(true);
            if (!isControlled) setInternalValue(next);
            // Match the option to preserve the original value type (e.g. number pageSize).
            const option = options.find((item) => String(item.value) === next);
            const typed = option ? option.value : next;
            onChange?.({ target: { value: typed, name } });
        };

        const observer = new MutationObserver(syncFromMirror);
        observer.observe(el, { attributes: true, subtree: true, attributeFilter: ['selected'] });

        const form = el.closest('form');
        form?.addEventListener('reset', syncFromMirror);

        return () => {
            observer.disconnect();
            form?.removeEventListener('reset', syncFromMirror);
        };
    }, [isControlled, onChange, name, options]);

    const handleChange = (option) => {
        const next = option ? option.value : '';
        currentRef.current = next;
        setTouched(true);
        if (!isControlled) setInternalValue(next);
        if (hiddenRef.current) hiddenRef.current.value = next === undefined || next === null ? '' : String(next);
        onChange?.({ target: { value: next, name } });
    };

    const searchable = isSearchable !== undefined ? isSearchable : options.length > 8;

    const selectStyles = useMemo(() => ({
        control: (base, state) => ({
            ...base,
            minHeight: 'var(--hrm-control-h, 40px)',
            borderRadius: 'var(--hrm-r-md, 8px)',
            borderColor: state.isFocused ? 'var(--hrm-primary, #4f46e5)' : 'var(--hrm-border, #e2e8f0)',
            boxShadow: state.isFocused ? '0 0 0 3px var(--hrm-primary-soft, #eef2ff)' : 'none',
            background: 'var(--hrm-surface, #fff)',
            fontSize: 'var(--hrm-fs-base, 14px)',
            color: 'var(--hrm-text, #0f172a)',
            cursor: 'pointer',
            '&:hover': { borderColor: 'var(--hrm-border-strong, #cbd5e1)' },
        }),
        valueContainer: (base) => ({ ...base, padding: '2px 10px' }),
        input: (base) => ({ ...base, color: 'var(--hrm-text, #0f172a)', margin: 0, outline: 'none' }),
        singleValue: (base) => ({ ...base, color: 'var(--hrm-text, #0f172a)' }),
        placeholder: (base) => ({ ...base, color: 'var(--hrm-muted-2, #94a3b8)' }),
        option: (base, state) => ({
            ...base,
            cursor: 'pointer',
            background: state.isSelected
                ? 'var(--hrm-primary, #4f46e5)'
                : state.isFocused
                    ? 'var(--hrm-primary-soft, #eef2ff)'
                    : 'transparent',
            color: state.isSelected ? '#fff' : 'var(--hrm-text, #0f172a)',
            padding: '8px 12px',
            fontSize: 'var(--hrm-fs-base, 14px)',
        }),
        menu: (base) => ({
            ...base,
            borderRadius: 'var(--hrm-r-md, 8px)',
            border: '1px solid var(--hrm-border, #e2e8f0)',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
            overflow: 'hidden',
            zIndex: 30,
        }),
        menuList: (base) => ({ ...base, padding: 4 }),
        dropdownIndicator: (base) => ({ ...base, color: 'var(--hrm-muted, #64748b)', padding: 8 }),
        clearIndicator: (base) => ({ ...base, color: 'var(--hrm-muted, #64748b)', padding: 8 }),
        indicatorSeparator: () => ({ display: 'none' }),
        noOptionsMessage: (base) => ({ ...base, color: 'var(--hrm-muted, #64748b)' }),
    }), []);

    return (
        <>
            <ReactSelect
                {...rest}
                inputId={id ? `${id}-react-select` : undefined}
                className="library-select"
                classNamePrefix="library-select"
                options={options}
                value={selectedOption}
                onChange={handleChange}
                onBlur={onBlur}
                isDisabled={disabled}
                isClearable={isClearable}
                isSearchable={searchable}
                placeholder={placeholder}
                aria-label={ariaLabel}
                aria-invalid={ariaInvalid}
                styles={selectStyles}
            />
            <select
                ref={hiddenRef}
                id={id}
                name={name}
                defaultValue={currentValue === undefined || currentValue === null ? '' : String(currentValue)}
                tabIndex={-1}
                aria-hidden="true"
                style={{ display: 'none' }}
            >
                {options.map((option, index) => (
                    <option key={`${option.value}-${index}`} value={option.value === undefined || option.value === null ? '' : String(option.value)}>
                        {option.label}
                    </option>
                ))}
            </select>
        </>
    );
}
