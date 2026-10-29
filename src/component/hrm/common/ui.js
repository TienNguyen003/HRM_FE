import { useEffect, useRef, useState } from 'react';
import classNames from 'classnames/bind';

import styles from './ui.module.scss';

const cx = classNames.bind(styles);

const statusTone = {
    Active: 'success',
    Approved: 'success',
    Completed: 'success',
    Present: 'success',
    Hired: 'success',
    'On Track': 'success',
    Pending: 'warning',
    Interview: 'info',
    Screening: 'info',
    Offer: 'info',
    'At Risk': 'warning',
    'On Leave': 'warning',
    Late: 'warning',
    Open: 'info',
    Rejected: 'danger',
    Inactive: 'neutral',
    Cancelled: 'danger',
    Draft: 'neutral',
    Archived: 'neutral',
};

export function PageHeader({ eyebrow, title, description, actions, children }) {
    return (
        <header className={cx('pageHeader')}>
            <div>
                {eyebrow && <p className={cx('eyebrow')}>{eyebrow}</p>}
                <h1>{title}</h1>
                {description && <p className={cx('description')}>{description}</p>}
                {children}
            </div>
            {actions && <div className={cx('headerActions')}>{actions}</div>}
        </header>
    );
}

export function MetricCard({ label, value, detail, icon, tone = 'primary' }) {
    return (
        <article className={cx('metricCard', `tone-${tone}`)}>
            <div className={cx('metricTop')}>
                <span className={cx('metricLabel')}>{label}</span>
                {icon && <span className={cx('metricIcon')}><i className={icon} aria-hidden="true" /></span>}
            </div>
            <strong className={cx('metricValue')}>{value}</strong>
            {detail && <span className={cx('metricDetail')}>{detail}</span>}
        </article>
    );
}

export function StatusBadge({ status, children }) {
    const tone = statusTone[status] || 'neutral';
    return <span className={cx('statusBadge', `status-${tone}`)}>{children || status}</span>;
}

export function SearchField({ value, onChange, placeholder = 'Search', label, className }) {
    return (
        <label className={cx('searchField', className)}>
            {label && <span>{label}</span>}
            <span className={cx('searchInputWrap')}>
                <i className="fas fa-search" aria-hidden="true" />
                <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
            </span>
        </label>
    );
}

export function EmptyState({ title, description, action, icon = 'fas fa-inbox' }) {
    return (
        <div className={cx('emptyState')}>
            <span className={cx('emptyIcon')}><i className={icon} aria-hidden="true" /></span>
            <h3>{title}</h3>
            {description && <p>{description}</p>}
            {action}
        </div>
    );
}

export function LoadingState({ rows = 4 }) {
    return (
        <div className={cx('loadingState')} aria-label="Loading" role="status">
            {Array.from({ length: rows }).map((_, index) => <span key={index} className={cx('skeletonLine')} />)}
        </div>
    );
}

export function ProgressBar({ value, tone = 'primary', label }) {
    const safeValue = Math.min(100, Math.max(0, Number(value) || 0));
    return (
        <div className={cx('progressWrap')}>
            {label && <div className={cx('progressLabel')}><span>{label}</span><strong>{safeValue}%</strong></div>}
            <div className={cx('progressTrack')} role="progressbar" aria-valuenow={safeValue} aria-valuemin="0" aria-valuemax="100">
                <span className={cx(`progress-${tone}`)} style={{ width: `${safeValue}%` }} />
            </div>
        </div>
    );
}

export function Tabs({ items, activeTab, onChange, label = 'Sections' }) {
    return (
        <div className={cx('tabs')} role="tablist" aria-label={label}>
            {items.map((item) => (
                <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === item.id}
                    className={cx('tab', { active: activeTab === item.id })}
                    onClick={() => onChange(item.id)}
                >
                    {item.icon && <i className={item.icon} aria-hidden="true" />}
                    {item.label}
                    {item.count !== undefined && <span className={cx('tabCount')}>{item.count}</span>}
                </button>
            ))}
        </div>
    );
}

/**
 * Traps Tab focus inside a container and restores focus to the trigger on
 * unmount. Without this, keyboard users could tab straight out of an open
 * modal into the page behind it.
 */
function useFocusTrap(open, containerRef) {
    useEffect(() => {
        if (!open) return undefined;
        const container = containerRef.current;
        if (!container) return undefined;

        const previouslyFocused = document.activeElement;

        const focusableSelector = [
            'a[href]',
            'button:not([disabled])',
            'input:not([disabled]):not([type="hidden"])',
            'select:not([disabled])',
            'textarea:not([disabled])',
            '[tabindex]:not([tabindex="-1"])',
        ].join(',');

        const focusables = () => Array.from(container.querySelectorAll(focusableSelector)).filter((el) => el.offsetParent !== null);

        // Focus the first meaningful control, or the dialog itself.
        const initial = focusables()[0];
        (initial || container).focus();

        const onKeyDown = (event) => {
            if (event.key !== 'Tab') return;
            const items = focusables();
            if (items.length === 0) {
                event.preventDefault();
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        container.addEventListener('keydown', onKeyDown);
        return () => {
            container.removeEventListener('keydown', onKeyDown);
            if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
        };
    }, [open, containerRef]);
}

/** Prevents the page behind a modal from scrolling while it is open. */
function useBodyScrollLock(locked) {
    useEffect(() => {
        if (!locked) return undefined;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previous;
        };
    }, [locked]);
}

export function Modal({ open, title, description, onClose, children, footer, size = 'md' }) {
    const dialogRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (event) => event.key === 'Escape' && onClose?.();
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    useBodyScrollLock(open);
    useFocusTrap(open, dialogRef);

    if (!open) return null;

    return (
        <div
            className={cx('modalBackdrop')}
            role="presentation"
            onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}
        >
            <section
                ref={dialogRef}
                className={cx('modalDialog', `modal-${size}`)}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                tabIndex={-1}
            >
                <header className={cx('modalHeader')}>
                    <div>
                        <h2>{title}</h2>
                        {description && <p>{description}</p>}
                    </div>
                    <button type="button" className={cx('iconButton')} onClick={onClose} aria-label="Close dialog">
                        <i className="fas fa-xmark" aria-hidden="true" />
                    </button>
                </header>
                <div className={cx('modalBody')}>{children}</div>
                {footer && <footer className={cx('modalFooter')}>{footer}</footer>}
            </section>
        </div>
    );
}


/** Confirmation dialog for destructive or irreversible actions. */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger', loading = false, onConfirm, onClose }) {
    return (
        <Modal
            open={open}
            title={title}
            onClose={onClose}
            size="sm"
            footer={(
                <>
                    <button type="button" className={cx('btnSecondary')} onClick={onClose} disabled={loading}>{cancelLabel}</button>
                    <button type="button" className={cx(tone === 'danger' ? 'btnDangerSolid' : 'btnPrimary')} onClick={onConfirm} disabled={loading}>
                        {loading && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                        {confirmLabel}
                    </button>
                </>
            )}
        >
            <div className={cx('confirmBody')}>
                <span className={cx('confirmIcon', `confirm-${tone}`)}><i className={tone === 'danger' ? 'fas fa-triangle-exclamation' : 'fas fa-circle-question'} aria-hidden="true" /></span>
                <p>{message}</p>
            </div>
        </Modal>
    );
}

/**
 * Column visibility dropdown for data tables.
 * Arrow keys move between options, Enter/Space toggles, Escape closes and
 * returns focus to the trigger.
 */
export function ColumnToggle({ columns, visible, onToggle, onReset }) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef(null);
    const triggerRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setOpen(false);
                triggerRef.current?.focus();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    const hiddenCount = columns.filter((column) => !visible.includes(column.id)).length;

    /** Roving focus across the checkbox list. */
    const onMenuKeyDown = (event) => {
        const keys = Array.from(containerRef.current?.querySelectorAll('input:not([disabled])') || []);
        if (keys.length === 0) return;
        const index = keys.indexOf(document.activeElement);
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            keys[(index + 1) % keys.length]?.focus();
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            keys[(index - 1 + keys.length) % keys.length]?.focus();
        }
    };

    return (
        <div className={cx('columnToggle')} ref={containerRef}>
            <button
                type="button"
                ref={triggerRef}
                className={cx('btnSecondary')}
                onClick={() => setOpen((current) => !current)}
                aria-expanded={open}
                aria-haspopup="true"
            >
                <i className="fas fa-table-columns" aria-hidden="true" />
                Columns
                {hiddenCount > 0 && <span className={cx('filterCount')}>{hiddenCount}</span>}
            </button>
            {open && (
                <div className={cx('columnMenu')} role="group" aria-label="Toggle columns" onKeyDown={onMenuKeyDown}>
                    {columns.map((column) => (
                        <label className={cx('columnOption')} key={column.id}>
                            <input
                                type="checkbox"
                                checked={visible.includes(column.id)}
                                onChange={() => onToggle(column.id)}
                                disabled={column.locked}
                            />
                            <span>{column.label}</span>
                        </label>
                    ))}
                    <button type="button" className={cx('columnReset')} onClick={onReset} disabled={hiddenCount === 0}>
                        Reset to default
                    </button>
                </div>
            )}
        </div>
    );
}


/** Standard pagination footer shared by every large table. */
export function PaginationBar({ page = 1, totalPages = 1, total = 0, from = 0, to = 0, pageSize = 10, onPageChange, onPageSizeChange, pageSizeOptions = [5, 10, 20, 50] }) {
    if (total === 0) return null;
    return (
        <div className={cx('paginationBar')}>
            <p className={cx('paginationInfo')}>
                Showing <strong>{from}</strong>–<strong>{to}</strong> of <strong>{total}</strong> records
            </p>
            <div className={cx('paginationControls')}>
                {onPageSizeChange && (
                    <label className={cx('pageSizeSelect')}>
                        <span>Rows</span>
                        <select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} aria-label="Rows per page">
                            {pageSizeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                    </label>
                )}
                <button type="button" className={cx('pageButton')} onClick={() => onPageChange?.(page - 1)} disabled={page <= 1} aria-label="Previous page">
                    <i className="fas fa-chevron-left" aria-hidden="true" />
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
                    <button
                        key={number}
                        type="button"
                        className={cx('pageButton', { active: number === page })}
                        onClick={() => onPageChange?.(number)}
                        aria-current={number === page ? 'page' : undefined}
                    >
                        {number}
                    </button>
                ))}
                <button type="button" className={cx('pageButton')} onClick={() => onPageChange?.(page + 1)} disabled={page >= totalPages} aria-label="Next page">
                    <i className="fas fa-chevron-right" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}

/** Sortable table header button. */
export function SortableHeader({ label, field, sort, sortDirection, onSort, className }) {
    const isActive = sort === field;
    return (
        <th className={className} aria-sort={isActive ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
            <button type="button" className={cx('sortButton', { active: isActive })} onClick={() => onSort?.(field)}>
                {label}
                <i className={cx('sortIcon', isActive && sortDirection === 'desc' ? 'fa-arrow-down' : 'fa-arrow-up')} aria-hidden="true" />
            </button>
        </th>
    );
}

export function Avatar({ initials, name, size = 'md', tone = 'primary' }) {
    return <span className={cx('avatar', `avatar-${size}`, `avatar-${tone}`)} title={name} aria-hidden="true">{initials || 'NA'}</span>;
}

export function ErrorState({ title = 'Something went wrong', description, onRetry }) {
    return (
        <EmptyState
            title={title}
            description={description}
            icon="fas fa-triangle-exclamation"
            action={onRetry && <button type="button" className={cx('btnPrimary')} onClick={onRetry}><i className="fas fa-rotate" aria-hidden="true" />Try again</button>}
        />
    );
}

