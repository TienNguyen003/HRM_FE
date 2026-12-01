/**
 * Legacy `Page` pagination.
 *
 * The previous implementation shelled out to rsuite's `<Pagination>` and pulled
 * in `rsuite/Pagination/styles/index.css` — a whole second component library
 * whose default theme clashed with the product palette. The pages that use it
 * pass the CURRENT page as `page` and the TOTAL NUMBER OF PAGES as `total`
 * (a very confusing contract), so this rewrite keeps that contract byte-for-byte
 * while rendering a compact, on-brand control:
 *
 *   totalPages <= 1  -> renders nothing
 *   otherwise        -> « ‹ 1 … n › » with the current page highlighted
 *
 * It preserves the `?page=…` query-string navigation behaviour the list pages
 * rely on, and additionally accepts `{ currentPage, totalPages }` for callers
 * (e.g. tables with server-side state) that do not use the query string.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import styles from './pagination.module.scss';

const cx = classNames.bind(styles);

/** Builds a compact windowed page list: [1, …, c-1, c, c+1, …, N]. */
function buildPageWindow(current, total) {
    const pages = new Set([1, total, current - 1, current, current + 1]);
    if (current <= 3) [2, 3, 4].forEach((n) => n < total && pages.add(n));
    if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => n > 1 && pages.add(n));

    const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
    const output = [];
    sorted.forEach((n, index) => {
        if (index > 0 && n - sorted[index - 1] > 1) output.push('…');
        output.push(n);
    });
    return output;
}

export const Page = ({ page, total, currentPage, totalPages, style }) => {
    // Legacy contract: `page` is the active page, `total` is the page count.
    const active = Number(currentPage ?? page) || 1;
    const count = Number(totalPages ?? total) || 0;

    const [activePage, setActivePage] = useState(active);
    const navigate = useNavigate();
    const { t } = useTranslation('ui');

    useEffect(() => {
        setActivePage(active);
    }, [active]);

    if (!count || count <= 1) return null;

    const goTo = (target) => {
        const next = Math.min(Math.max(1, target), count);
        setActivePage(next);
        const url = new URL(window.location.href);
        url.searchParams.set('page', String(next));
        navigate(url.pathname + url.search);
    };

    const items = buildPageWindow(activePage, count);

    return (
        <nav className={cx('pagination')} style={style} aria-label={t('aria.pagination')}>
            <button type="button" className={cx('pageButton', 'edge')} onClick={() => goTo(1)} disabled={activePage === 1} aria-label={t('aria.firstPage')}>
                <i className="fas fa-angles-left" aria-hidden="true" />
            </button>
            <button type="button" className={cx('pageButton', 'edge')} onClick={() => goTo(activePage - 1)} disabled={activePage === 1} aria-label={t('aria.previousPage')}>
                <i className="fas fa-angle-left" aria-hidden="true" />
            </button>
            {items.map((item, index) =>
                item === '…' ? (
                    <span key={`ellipsis-${index}`} className={cx('ellipsis')} aria-hidden="true">
                        …
                    </span>
                ) : (
                    <button
                        key={item}
                        type="button"
                        className={cx('pageButton', { active: item === activePage })}
                        onClick={() => goTo(item)}
                        aria-current={item === activePage ? 'page' : undefined}
                        aria-label={t('aria.page', { page: item })}
                    >
                        {item}
                    </button>
                ),
            )}
            <button type="button" className={cx('pageButton', 'edge')} onClick={() => goTo(activePage + 1)} disabled={activePage === count} aria-label={t('aria.nextPage')}>
                <i className="fas fa-angle-right" aria-hidden="true" />
            </button>
            <button type="button" className={cx('pageButton', 'edge')} onClick={() => goTo(count)} disabled={activePage === count} aria-label={t('aria.lastPage')}>
                <i className="fas fa-angles-right" aria-hidden="true" />
            </button>
        </nav>
    );
};
