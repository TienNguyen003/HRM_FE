import classNames from 'classnames/bind';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, StatusBadge } from '../../hrm/common/ui';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';
import { CreateDayOff } from './index';

const cx = classNames.bind(styles);

const emptyFilters = { name: '', status: '' };

function LeaveCategories() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['holidays', 'translation']);

    const [categories, setCategories] = useState([]);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, totalItems: 0, totalItemsPerPage: 30 });
    const [filters, setFilters] = useState(emptyFilters);
    const [applied, setApplied] = useState(emptyFilters);
    const [page, setPage] = useState(1);
    const [editor, setEditor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const permissions = state.account?.role?.permissions ?? [];

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const query = new URLSearchParams({ pageNumber: String(page), nameDay: applied.name, status: applied.status });
            const response = await fetch(`${BASE_URL}day_off_categories/search?${query.toString()}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('LOAD_FAILED');
            setCategories(data.result || []);
            setPageInfo(data.page || { currentPage: page, totalItems: 0, totalItemsPerPage: 30 });
        } catch {
            setError(t('categories.loadError'));
        } finally {
            setLoading(false);
        }
    }, [applied, page, state.user, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'LEAV_VIEW', true);
        setPage(Number(new URLSearchParams(window.location.search).get('page')) || 1);
    }, [state.isAuthenticated, state.loading]);

    useEffect(() => {
        if (state.isAuthenticated && !state.loading) load();
    }, [load, state.isAuthenticated, state.loading]);

    const submit = (event) => {
        event.preventDefault();
        setPage(1);
        setApplied({ ...filters });
    };

    const clear = () => {
        setFilters(emptyFilters);
        setApplied(emptyFilters);
        setPage(1);
    };

    const toggleStatus = async (item) => {
        const status = item.status ? 0 : 1;
        try {
            const response = await fetch(`${BASE_URL}day_off_categories/stt?id=${encodeURIComponent(item.id)}&status=${status}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('STATUS_FAILED');
            toast.success(t('categories.statusChanged'));
            await load();
        } catch {
            toast.error(t('categories.statusError'));
        }
    };

    const totalItems = Number(pageInfo.totalItems) || 0;
    const perPage = Number(pageInfo.totalItemsPerPage) || 30;
    const activeCount = categories.filter((item) => Number(item.status) === 1).length;
    const canCreate = checkRole(permissions, 'LEAV_ADD');
    const closeEditor = () => { setEditor(null); load(); };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('categories.title')}
                description={t('categories.subtitle')}
                actions={
                    <>
                        {canCreate && (
                            <button type="button" className={cx('btnPrimary')} onClick={() => setEditor({ mode: 'create', title: t('form.newCategory') })}>
                                <i className="fas fa-plus" aria-hidden="true" />{t('categories.new')}
                            </button>
                        )}
                        <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}>
                            <i className="fas fa-rotate" aria-hidden="true" />{t('categories.refresh')}
                        </button>
                    </>
                }
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.categories.label')} value={categories.length} detail={t('metrics.categories.detail')} icon="fas fa-tag" tone="info" />
                <MetricCard label={t('metrics.activeCategories.label')} value={activeCount} detail={t('metrics.activeCategories.detail')} icon="fas fa-circle-check" tone="success" />
            </div>

            <section className={cx('section')}>
                <form className={cx('toolbar')} onSubmit={submit}>
                    <label className={cx('formField')}>
                        <span>{t('columns.categoryName')}</span>
                        <input type="search" value={filters.name} placeholder={t('categories.searchPlaceholder')} onChange={(event) => setFilters((current) => ({ ...current, name: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('columns.status')}</span>
                        <LibrarySelect value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
                            <option value="">{t('categories.allStatuses')}</option>
                            <option value="1">{t('categories.active')}</option>
                            <option value="0">{t('categories.inactive')}</option>
                        </LibrarySelect>
                    </label>
                    <div className={cx('toolbarActions')}>
                        <button type="submit" className={cx('btnPrimary')}><i className="fas fa-magnifying-glass" aria-hidden="true" />{t('categories.search')}</button>
                        {(applied.name || applied.status) && <button type="button" className={cx('btnGhost')} onClick={clear}><i className="fas fa-xmark" aria-hidden="true" />{t('categories.clearFilters')}</button>}
                    </div>
                </form>

                {loading ? (
                    <LoadingState rows={5} />
                ) : error ? (
                    <ErrorState title={t('categories.loadErrorTitle')} description={error} onRetry={load} />
                ) : categories.length === 0 ? (
                    <EmptyState
                        title={t('categories.emptyTitle')}
                        description={t('categories.emptyDescription')}
                        icon="fas fa-tag"
                        action={(applied.name || applied.status) ? <button type="button" className={cx('btnSecondary')} onClick={clear}>{t('categories.clearFilters')}</button> : null}
                    />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.no')}</th>
                                        <th>{t('columns.categoryName')}</th>
                                        <th>{t('columns.categoryHours')}</th>
                                        <th>{t('columns.updatedAt')}</th>
                                        <th>{t('columns.status')}</th>
                                        <th className={cx('actionsHead')}>{t('columns.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {categories.map((item, index) => (
                                        <tr key={item.id || index}>
                                            <td>{(Number(pageInfo.currentPage || page) - 1) * perPage + index + 1}</td>
                                            <td><strong>{item.nameDay}</strong></td>
                                            <td>{item.timeDay}h</td>
                                            <td>{item.timeUpdate ? `${String(item.timeUpdate).slice(0, 10)} ${String(item.timeUpdate).slice(11, 16)}` : '—'}</td>
                                            <td>
                                                <span
                                                    role="button"
                                                    tabIndex={0}
                                                    className={`statusBadge ${Number(item.status) === 1 ? 'status-success' : 'status-neutral'}`}
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={() => toggleStatus(item)}
                                                    onKeyDown={(event) => {
                                                        if (event.key === 'Enter' || event.key === ' ') {
                                                            event.preventDefault();
                                                            toggleStatus(item);
                                                        }
                                                    }}
                                                    aria-label={t('categories.statusChanged')}
                                                >
                                                    {Number(item.status) === 1 ? t('categories.active') : t('categories.inactive')}
                                                </span>
                                            </td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    <button type="button" className={cx('tableAction')} onClick={() => setEditor({ mode: 'edit', itemId: item.id, title: t('form.editCategory') })} aria-label={t('form.editCategory')}>
                                                        <i className="fas fa-pen" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className={cx('cardList', 'mobileOnly')}>
                            {categories.map((item, index) => (
                                <article className={cx('entityCard')} key={item.id || index}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.nameDay}</strong>
                                            <span>{item.timeDay}h · {String(item.timeUpdate || '').slice(0, 10)}</span>
                                        </div>
                                        <StatusBadge status={Number(item.status) === 1 ? 'Active' : 'Inactive'}>
                                            {Number(item.status) === 1 ? t('categories.active') : t('categories.inactive')}
                                        </StatusBadge>
                                    </div>
                                    <div className={cx('entityCardActions')}>
                                        <button type="button" className={cx('btnSecondary', 'btnSm')} onClick={() => toggleStatus(item)}><i className="fas fa-power-off" aria-hidden="true" />{t('columns.status')}</button>
                                        <button type="button" className={cx('btnSecondary', 'btnSm')} onClick={() => setEditor({ mode: 'edit', itemId: item.id, title: t('form.editCategory') })}><i className="fas fa-pen" aria-hidden="true" />{t('form.editCategory')}</button>
                                    </div>
                                </article>
                            ))}
                        </div>

                        <PaginationBar
                            page={Number(pageInfo.currentPage || page)}
                            totalPages={Math.max(1, Math.ceil(totalItems / perPage))}
                            total={totalItems}
                            from={(Number(pageInfo.currentPage || page) - 1) * perPage + 1}
                            to={Math.min(Number(pageInfo.currentPage || page) * perPage, totalItems)}
                            pageSize={perPage}
                            onPageChange={setPage}
                        />
                    </>
                )}
            </section>

            <Modal open={Boolean(editor)} size="sm" title={editor?.title || t('form.newCategory')} onClose={closeEditor}>
                {editor && (
                    <CreateDayOff
                        key={`${editor.mode}-${editor.itemId || 'new'}`}
                        mode={editor.mode}
                        itemId={editor.itemId}
                        inModal
                        onDone={closeEditor}
                    />
                )}
            </Modal>
        </div>
    );
}

export default LeaveCategories;
