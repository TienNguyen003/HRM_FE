import classNames from 'classnames/bind';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../../config/config';
import { useAuth } from '../../../../untils/AuthContext';
import { WebSocketService } from '../../../../untils/WebSocketService';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, SortableHeader } from '../../../hrm/common/ui';
import LibrarySelect from '../../../hrm/common/LibrarySelect.js';
import BankAccountForm from './bank_form';

const cx = classNames.bind(styles);

const emptyFilters = { name: '', nameBank: '', priority: '', status: '' };

function Bank() {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['bankAccounts', 'translation']);

    const [records, setRecords] = useState([]);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, totalItems: 0, totalItemsPerPage: 30 });
    const [filters, setFilters] = useState(emptyFilters);
    const [applied, setApplied] = useState(emptyFilters);
    const [sort, setSort] = useState('id');
    const [direction, setDirection] = useState('asc');
    const [page, setPage] = useState(1);
    const [editor, setEditor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const permissions = state.account?.role?.permissions ?? [];
    const roleName = state.account?.role?.name ?? '';
    const ownEmployeeId = roleName && isSelfScoped() ? state.account?.employee?.id || '' : '';
    const isEmployee = Boolean(ownEmployeeId);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const query = new URLSearchParams({
                pageNumber: String(page),
                ...applied,
                id: ownEmployeeId,
                sort,
                desc: direction,
            });
            const response = await fetch(`${BASE_URL}bank_accounts?${query.toString()}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('LOAD_FAILED');
            setRecords(data.result || []);
            setPageInfo(data.page || { currentPage: page, totalItems: 0, totalItemsPerPage: 30 });
        } catch {
            setError(t('loadError'));
        } finally {
            setLoading(false);
        }
    }, [applied, direction, ownEmployeeId, page, sort, state.user, t]);

    const loadRef = useRef(load);
    useEffect(() => { loadRef.current = load; }, [load]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'BANK_VIEW', true);
        setPage(Number(new URLSearchParams(window.location.search).get('page')) || 1);
        const cleanup = WebSocketService({ urlWs: 'bank', callback: () => loadRef.current() });
        return cleanup;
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

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            const response = await fetch(`${BASE_URL}bank_accounts?id=${encodeURIComponent(confirmTarget)}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('DELETE_FAILED');
            setConfirmTarget(null);
            toast.success(t('deleted'));
            await load();
        } catch {
            toast.error(t('deleteError'));
        } finally {
            setDeleting(false);
        }
    };

    const toggleStatus = async (item) => {
        const status = item.status ? 0 : 1;
        try {
            const response = await fetch(`${BASE_URL}bank_accounts/stt?id=${encodeURIComponent(item.id)}&status=${status}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('STATUS_FAILED');
            toast.success(t('statusChanged'));
            await load();
        } catch {
            toast.error(t('statusError'));
        }
    };

    const onSort = (field) => {
        if (sort === field) setDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
        else { setSort(field); setDirection('asc'); }
        setPage(1);
    };

    const canAdd = checkRole(permissions, 'BANK_ADD');
    const canEdit = checkRole(permissions, 'BANK_EDIT');
    const canDelete = checkRole(permissions, 'BANK_DELETE');
    const totalItems = Number(pageInfo.totalItems) || 0;
    const perPage = Number(pageInfo.totalItemsPerPage) || 30;
    const activeCount = useMemo(() => records.filter((item) => Number(item.status) === 1).length, [records]);
    const closeEditor = () => { setEditor(null); load(); };

    const statusCell = (item) => (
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
            aria-label={t('statusChanged')}
        >
            {Number(item.status) === 1 ? t('active') : t('inactive')}
        </span>
    );

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('subtitle')}
                actions={
                    <>
                        {canAdd && !isEmployee && (
                            <button type="button" className={cx('btnPrimary')} onClick={() => setEditor({ mode: 'create', title: t('form.new') })}>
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
                <MetricCard label={t('metrics.total.label')} value={records.length} detail={t('metrics.total.detail')} icon="fas fa-building-columns" tone="info" />
                <MetricCard label={t('metrics.active.label')} value={activeCount} detail={t('metrics.active.detail')} icon="fas fa-circle-check" tone="success" />
            </div>

            <section className={cx('section')}>
                <form className={cx('toolbar')} onSubmit={submit}>
                    <label className={cx('formField')}>
                        <span>{t('columns.employee')}</span>
                        <input type="search" value={filters.name} placeholder={t('searchName')} onChange={(event) => setFilters((current) => ({ ...current, name: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('columns.bankName')}</span>
                        <input type="search" value={filters.nameBank} placeholder={t('searchBank')} onChange={(event) => setFilters((current) => ({ ...current, nameBank: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('columns.priority')}</span>
                        <LibrarySelect value={filters.priority} onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value }))}>
                            <option value="">{t('allPriorities')}</option>
                            {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}</option>)}
                        </LibrarySelect>
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('columns.status')}</span>
                        <LibrarySelect value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
                            <option value="">{t('allStatuses')}</option>
                            <option value="1">{t('active')}</option>
                            <option value="0">{t('inactive')}</option>
                        </LibrarySelect>
                    </label>
                    <div className={cx('toolbarActions')}>
                        <button type="submit" className={cx('btnPrimary')}><i className="fas fa-magnifying-glass" aria-hidden="true" />{t('search')}</button>
                        {Object.values(applied).some(Boolean) && <button type="button" className={cx('btnGhost')} onClick={clear}><i className="fas fa-xmark" aria-hidden="true" />{t('clearFilters')}</button>}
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
                        icon="fas fa-building-columns"
                        action={Object.values(applied).some(Boolean) ? <button type="button" className={cx('btnSecondary')} onClick={clear}>{t('clearFilters')}</button> : null}
                    />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.no')}</th>
                                        <SortableHeader label={t('columns.employee')} field="employee.name" sort={sort} sortDirection={direction} onSort={onSort} />
                                        <SortableHeader label={t('columns.bankName')} field="nameBank" sort={sort} sortDirection={direction} onSort={onSort} />
                                        <SortableHeader label={t('columns.owner')} field="owner" sort={sort} sortDirection={direction} onSort={onSort} />
                                        <SortableHeader label={t('columns.number')} field="numberBank" sort={sort} sortDirection={direction} onSort={onSort} />
                                        <SortableHeader label={t('columns.priority')} field="priority" sort={sort} sortDirection={direction} onSort={onSort} />
                                        {canEdit && <th>{t('columns.status')}</th>}
                                        {(canEdit || canDelete) && <th className={cx('actionsHead')}>{t('columns.actions')}</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.map((item, index) => (
                                        <tr key={item.id || index}>
                                            <td>{(Number(pageInfo.currentPage || page) - 1) * perPage + index + 1}</td>
                                            <td><strong>{item.employee?.name || '—'}</strong></td>
                                            <td>{item.nameBank}</td>
                                            <td>{item.owner}</td>
                                            <td>{item.numberBank}</td>
                                            <td>{item.priority}</td>
                                            {canEdit && <td>{statusCell(item)}</td>}
                                            {(canEdit || canDelete) && (
                                                <td>
                                                    <div className={cx('tableActions')}>
                                                        {canEdit && (
                                                            <button type="button" className={cx('tableAction')} onClick={() => setEditor({ mode: 'edit', itemId: item.id, title: t('form.edit') })} aria-label={t('form.edit')}>
                                                                <i className="fas fa-pen" aria-hidden="true" />
                                                            </button>
                                                        )}
                                                        {canDelete && (
                                                            <button type="button" className={cx('tableAction')} onClick={() => setConfirmTarget(item.id)} aria-label={t('delete')}>
                                                                <i className="fas fa-trash-can" aria-hidden="true" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            )}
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
                                            <span>{item.nameBank} · {item.numberBank}</span>
                                        </div>
                                        {canEdit && statusCell(item)}
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('columns.owner')}</dt><dd>{item.owner}</dd></div>
                                        <div><dt>{t('columns.priority')}</dt><dd>{item.priority}</dd></div>
                                    </dl>
                                    {(canEdit || canDelete) && (
                                        <div className={cx('entityCardActions')}>
                                            {canEdit && <button type="button" className={cx('btnSecondary', 'btnSm')} onClick={() => setEditor({ mode: 'edit', itemId: item.id, title: t('form.edit') })}><i className="fas fa-pen" aria-hidden="true" />{t('form.edit')}</button>}
                                            {canDelete && <button type="button" className={cx('btnDanger', 'btnSm')} onClick={() => setConfirmTarget(item.id)}><i className="fas fa-trash-can" aria-hidden="true" />{t('delete')}</button>}
                                        </div>
                                    )}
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
                {editor && (
                    <BankAccountForm
                        key={`${editor.mode}-${editor.itemId || 'new'}`}
                        mode={editor.mode}
                        itemId={editor.itemId}
                        onDone={closeEditor}
                    />
                )}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={t('delete')}
                message={t('confirmDelete')}
                confirmLabel={t('delete')}
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </div>
    );
}

export default Bank;
