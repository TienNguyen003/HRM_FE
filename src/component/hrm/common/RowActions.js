import classNames from 'classnames/bind';

import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

/**
 * Shared row-action cell used by the legacy list pages so they match the
 * Employee directory: one "Actions" column with compact icon buttons instead
 * of separate Edit/Delete columns.
 */
export function RowActions({ children }) {
    return <div className={cx('tableActions')}>{children}</div>;
}

/** An icon-only action. Renders an anchor when `href` is provided. */
export function RowAction({ icon, label, href, onClick, tone, target, rel }) {
    const className = cx('tableAction', { dangerAction: tone === 'danger' });
    const content = <i className={icon} aria-hidden="true" />;
    const common = { className, title: label, 'aria-label': label };
    if (href) {
        return <a {...common} href={href} target={target} rel={rel}>{content}</a>;
    }
    return <button {...common} type="button" onClick={onClick}>{content}</button>;
}
