import classNames from 'classnames/bind';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { formatter } from '../ingredient';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, StatusBadge, Tabs } from '../../hrm/common/ui';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';
import { ApprovelsAd, CreateAd } from './index';

const cx = classNames.bind(styles);

const emptyFilters = { name: '', status: '' };
const statusOptions = [
    { value: '0', key: '0' },
    { value: '1', key: '1' },
    { value: '2', key: '2' },
    { value: '3', key: '3' },
];
const statusTone = { 0: 'Pending', 1: 'Approved', 2: 'Rejected', 3: 'Cancelled' };

const formatDateTime = (value) => (value ? `${String(value).slice(0, 10)} ${String(value).slice(11, 16)}` : '—');

function Advances() {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['advances', 'translation']);

    // Old deep links to the removed approval page still open the matching tab.
    const initialTab = window.location.pathname.includes('/advances/approvals') ? 'approvals' : 'requests';

    const [records, setRecords] = useState([]);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, totalItems: 0, totalItemsPerPage: 30 });
    const [filters, setFilters] = useState(emptyFilters);
    const [applied, setApplied] = useState(emptyFilters);
    const [tab, setTab] = useState(initialTab);
    const [page, setPage] = useState(1);
    const [editor, setEditor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const isApprovals = tab === 'approvals';
    const advanceTabs = [
        { id: 'requests', label: t('tabs.requests'), icon: 'fas fa-inbox' },
        { id: 'approvals', label: t('tabs.approvals'), icon: 'fas fa-user-check' },
    ];
    const permissions = state.account?.role?.permissions ?? [];
    const roleName = state.account?.role?.name ?? '';
    const ownEmployeeId = roleName && isSelfScoped() ? state.account?.employee?.id || '' : '';

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const query = new URLSearchParams({
                pageNumber: String(page),
                name: applied.name,
                status: isApprovals ? '0' : applied.status,
                id: ownEmployeeId,
            });
            const response = await fetch(`${BASE_URL}advances?${query.toString()}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303 && !Array.isArray(data.result)) throw new Error('LOAD_FAILED');
            setRecords(data.result || []);
            setPageInfo(data.page || { currentPage: page, totalItems: 0, totalItemsPerPage: 30 });
        } catch {
            setError(t('loadError'));
        } finally {
            setLoading(false);
        }
    }, [applied, isApprovals, ownEmployeeId, page, state.user, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'ADV_VIEW', true);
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

    const canCreate = checkRole(permissions, 'ADV_ADD') && !ownEmployeeId && !isApprovals;
    const totalItems = Number(pageInfo.totalItems) || 0;
    const perPage = Number(pageInfo.totalItemsPerPage) || 30;
    const pendingCount = records.filter((item) => Number(item.status) === 0).length;
    const closeEditor = () => { setEditor(null); load(); };

    const openItem = (item) => {
        if (isApprovals) setEditor({ kind: 'approval', itemId: item.id, title: t('form.edit') });
        else setEditor({ kind: 'form', itemId: item.id, title: t('form.edit') });
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={isApprovals ? t('approvalsTitle') : t('title')}
                description={isApprovals ? t('approvalsSubtitle') : t('subtitle')}
                actions={
                    <>
                        {canCreate && (
                            <button type="button" className={cx('btnPrimary')} onClick={() => setEditor({ kind: 'form', title: t('form.new') })}>
                                <i className="fas fa-plus" aria-hidden="true" />{t('new')}
                            </button>
                        )}
                        <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}>
                            <i className="fas fa-rotate" aria-hidden="true" />{t('refresh')}
                        </button>
                    </>
                }
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.total.label')} value={records.length} detail={t('metrics.total.detail')} icon="fas fa-hand-holding-dollar" tone="info" />
                <MetricCard label={t('metrics.pending.label')} value={pendingCount} detail={t('metrics.pending.detail')} icon="fas fa-hourglass-half" tone="warning" />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('records.title')}</h2>
                        <p>{isApprovals ? t('approvalsSubtitle') : t('records.subtitle')}</p>
                    </div>
                    <Tabs
                        items={advanceTabs}
                        activeTab={tab}
                        onChange={(next) => { setTab(next); setPage(1); setEditor(null); }}
                        label={t('records.title')}
                    />
                </div>

                <form className={cx('toolbar')} onSubmit={submit}>
                    <label className={cx('formField')}>
                        <span>{t('columns.employee')}</span>
                        <input type="search" value={filters.name} placeholder={t('searchName')} onChange={(event) => setFilters((current) => ({ ...current, name: event.target.value }))} />
                    </label>
                    {!isApprovals && (
                        <label className={cx('formField')}>
                            <span>{t('columns.status')}</span>
                            <LibrarySelect value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
                                <option value="">{t('allStatuses')}</option>
                                {statusOptions.map((option) => <option key={option.value} value={option.value}>{t(`statuses.${option.key}`)}</option>)}
                            </LibrarySelect>
                        </label>
                    )}
                    <div className={cx('toolbarActions')}>
                        <button type="submit" className={cx('btnPrimary')}><i className="fas fa-magnifying-glass" aria-hidden="true" />{t('search')}</button>
                        {(applied.name || applied.status) && <button type="button" className={cx('btnGhost')} onClick={clear}><i className="fas fa-xmark" aria-hidden="true" />{t('clearFilters')}</button>}
                    </div>
                </form>

                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title={t('loadErrorTitle')} description={error} onRetry={load} />
                ) : records.length === 0 ? (
                    <EmptyState
                        title={t('emptyTitle')}
                        description={t('emptyDescription')}
                        icon="fas fa-hand-holding-dollar"
                        action={(applied.name || applied.status) ? <button type="button" className={cx('btnSecondary')} onClick={clear}>{t('clearFilters')}</button> : null}
                    />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.no')}</th>
                                        <th>{t('columns.employee')}</th>
                                        <th>{t('columns.requestTime')}</th>
                                        <th>{t('columns.money')}</th>
                                        <th>{t('columns.approvedBy')}</th>
                                        <th>{t('columns.approvalTime')}</th>
                                        <th>{t('columns.status')}</th>
                                        <th className={cx('actionsHead')}>{t('columns.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.map((item, index) => (
                                        <tr key={item.id || index}>
                                            <td>{(Number(pageInfo.currentPage || page) - 1) * perPage + index + 1}</td>
                                            <td><strong>{item.employee?.name || '—'}</strong></td>
                                            <td>{formatDateTime(item.requestTime)}</td>
                                            <td>{formatter.format(item.money || 0)}</td>
                                            <td>{item.approvedBy || '—'}</td>
                                            <td>{formatDateTime(item.approvalTime)}</td>
                                            <td><StatusBadge status={statusTone[item.status] || 'Pending'}>{t(`statuses.${item.status ?? 0}`)}</StatusBadge></td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    <button type="button" className={cx('tableAction')} onClick={() => openItem(item)} aria-label={t('form.edit')}>
                                                        <i className={isApprovals ? 'fas fa-eye' : 'fas fa-pen'} aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className={cx('cardList', 'mobileOnly')}>
                            {records.map((item, index) => (
                                <article className={cx('entityCard')} key={item.id || index}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.employee?.name || '—'}</strong>
                                            <span>{formatDateTime(item.requestTime)}</span>
                                        </div>
                                        <StatusBadge status={statusTone[item.status] || 'Pending'}>{t(`statuses.${item.status ?? 0}`)}</StatusBadge>
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('columns.money')}</dt><dd>{formatter.format(item.money || 0)}</dd></div>
                                        <div><dt>{t('columns.approvedBy')}</dt><dd>{item.approvedBy || '—'}</dd></div>
                                    </dl>
                                    <div className={cx('entityCardActions')}>
                                        <button type="button" className={cx('btnSecondary', 'btnSm')} onClick={() => openItem(item)}><i className={isApprovals ? 'fas fa-eye' : 'fas fa-pen'} aria-hidden="true" />{t('form.edit')}</button>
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

            <Modal open={Boolean(editor)} size="lg" title={editor?.title || t('form.new')} onClose={closeEditor}>
                {editor?.kind === 'approval' ? (
                    <ApprovelsAd itemId={editor.itemId} onDone={closeEditor} />
                ) : editor ? (
                    <CreateAd itemId={editor.itemId} mode={editor.itemId ? 'edit' : 'create'} onDone={closeEditor} />
                ) : null}
            </Modal>
        </div>
    );
}

export default Advances;
