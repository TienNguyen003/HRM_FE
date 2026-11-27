import classNames from 'classnames/bind';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar } from '../../hrm/common/ui';
import { CreateHolidays } from './index';

const cx = classNames.bind(styles);

function Holidays() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['holidays', 'translation']);

    const [holidays, setHolidays] = useState([]);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, totalItems: 0, totalItemsPerPage: 30 });
    const [name, setName] = useState('');
    const [appliedName, setAppliedName] = useState('');
    const [page, setPage] = useState(1);
    const [editor, setEditor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const permissions = state.account?.role?.permissions ?? [];

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const query = new URLSearchParams({ pageNumber: String(page), name: appliedName });
            const response = await fetch(`${BASE_URL}holidays?${query.toString()}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('LOAD_FAILED');
            setHolidays(data.result || []);
            setPageInfo(data.page || { currentPage: page, totalItems: 0, totalItemsPerPage: 30 });
        } catch {
            setError(t('holidays.loadError'));
        } finally {
            setLoading(false);
        }
    }, [appliedName, page, state.user, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'HOLI_VIEW', true);
        setPage(Number(new URLSearchParams(window.location.search).get('page')) || 1);
    }, [state.isAuthenticated, state.loading]);

    useEffect(() => {
        if (state.isAuthenticated && !state.loading) load();
    }, [load, state.isAuthenticated, state.loading]);

    const submit = (event) => {
        event.preventDefault();
        setPage(1);
        setAppliedName(name);
    };

    const clear = () => {
        setName('');
        setAppliedName('');
        setPage(1);
    };

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            const response = await fetch(`${BASE_URL}holidays?holidayId=${encodeURIComponent(confirmTarget)}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('DELETE_FAILED');
            setConfirmTarget(null);
            toast.success(t('holidays.deleted'));
            await load();
        } catch {
            toast.error(t('holidays.deleteError'));
        } finally {
            setDeleting(false);
        }
    };

    const totalItems = Number(pageInfo.totalItems) || 0;
    const perPage = Number(pageInfo.totalItemsPerPage) || 30;
    const totalHours = holidays.reduce((sum, item) => sum + (Number(item.totalTime) || 0), 0);
    const canCreate = checkRole(permissions, 'HOLI_ADD');

    const closeEditor = () => { setEditor(null); load(); };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('holidays.title')}
                description={t('holidays.subtitle')}
                actions={
                    <>
                        {canCreate && (
                            <button type="button" className={cx('btnPrimary')} onClick={() => setEditor({ mode: 'create', title: t('form.newHoliday') })}>
                                <i className="fas fa-plus" aria-hidden="true" />{t('holidays.new')}
                            </button>
                        )}
                        <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}>
                            <i className="fas fa-rotate" aria-hidden="true" />{t('holidays.refresh')}
                        </button>
                    </>
                }
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.holidays.label')} value={holidays.length} detail={t('metrics.holidays.detail')} icon="fas fa-umbrella-beach" tone="info" />
                <MetricCard label={t('metrics.hours.label')} value={`${totalHours}h`} detail={t('metrics.hours.detail')} icon="fas fa-clock" tone="primary" />
            </div>

            <section className={cx('section')}>
                <form className={cx('toolbar')} onSubmit={submit}>
                    <label className={cx('formField')}>
                        <span>{t('columns.name')}</span>
                        <input type="search" value={name} placeholder={t('holidays.searchPlaceholder')} onChange={(event) => setName(event.target.value)} />
                    </label>
                    <div className={cx('toolbarActions')}>
                        <button type="submit" className={cx('btnPrimary')}><i className="fas fa-magnifying-glass" aria-hidden="true" />{t('holidays.search')}</button>
                        {appliedName && <button type="button" className={cx('btnGhost')} onClick={clear}><i className="fas fa-xmark" aria-hidden="true" />{t('holidays.clearFilters')}</button>}
                    </div>
                </form>

                {loading ? (
                    <LoadingState rows={5} />
                ) : error ? (
                    <ErrorState title={t('holidays.loadErrorTitle')} description={error} onRetry={load} />
                ) : holidays.length === 0 ? (
                    <EmptyState
                        title={t('holidays.emptyTitle')}
                        description={t('holidays.emptyDescription')}
                        icon="fas fa-umbrella-beach"
                        action={appliedName ? <button type="button" className={cx('btnSecondary')} onClick={clear}>{t('holidays.clearFilters')}</button> : null}
                    />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.no')}</th>
                                        <th>{t('columns.name')}</th>
                                        <th>{t('columns.start')}</th>
                                        <th>{t('columns.end')}</th>
                                        <th>{t('columns.hours')}</th>
                                        <th className={cx('actionsHead')}>{t('columns.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {holidays.map((item, index) => (
                                        <tr key={item.id || index}>
                                            <td>{(Number(pageInfo.currentPage || page) - 1) * perPage + index + 1}</td>
                                            <td><strong>{item.name}</strong></td>
                                            <td>{item.startTime}</td>
                                            <td>{item.endTime}</td>
                                            <td>{item.totalTime}h</td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    <button type="button" className={cx('tableAction')} onClick={() => setEditor({ mode: 'edit', itemId: item.id, title: t('form.editHoliday') })} aria-label={t('form.editHoliday')}>
                                                        <i className="fas fa-pen" aria-hidden="true" />
                                                    </button>
                                                    <button type="button" className={cx('tableAction')} onClick={() => setConfirmTarget(item.id)} aria-label={t('holidays.confirmDelete')}>
                                                        <i className="fas fa-trash-can" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className={cx('cardList', 'mobileOnly')}>
                            {holidays.map((item, index) => (
                                <article className={cx('entityCard')} key={item.id || index}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.name}</strong>
                                            <span>{item.startTime} → {item.endTime}</span>
                                        </div>
                                        <span className="statusBadge status-info">{item.totalTime}h</span>
                                    </div>
                                    <div className={cx('entityCardActions')}>
                                        <button type="button" className={cx('btnSecondary', 'btnSm')} onClick={() => setEditor({ mode: 'edit', itemId: item.id, title: t('form.editHoliday') })}><i className="fas fa-pen" aria-hidden="true" />{t('form.editHoliday')}</button>
                                        <button type="button" className={cx('btnDanger', 'btnSm')} onClick={() => setConfirmTarget(item.id)}><i className="fas fa-trash-can" aria-hidden="true" />{t('holidays.delete')}</button>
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

            <Modal open={Boolean(editor)} size="lg" title={editor?.title || t('form.newHoliday')} onClose={closeEditor}>
                {editor && (
                    <CreateHolidays
                        key={`${editor.mode}-${editor.itemId || 'new'}`}
                        mode={editor.mode}
                        itemId={editor.itemId}
                        inModal
                        onDone={closeEditor}
                    />
                )}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={t('holidays.delete')}
                message={t('holidays.confirmDelete')}
                confirmLabel={t('holidays.delete')}
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </div>
    );
}

export default Holidays;
