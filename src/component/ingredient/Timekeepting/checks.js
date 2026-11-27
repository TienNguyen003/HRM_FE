import classNames from 'classnames/bind';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { getStructures } from '../ingredient';
import { useAuth } from '../../../untils/AuthContext';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, StatusBadge } from '../../hrm/common/ui';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';
import { Create } from './index';

const cx = classNames.bind(styles);

const emptyFilters = { name: '', date: '', department: '' };

function Checks() {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['checkIn', 'translation']);

    const [records, setRecords] = useState([]);
    const [structures, setStructures] = useState([]);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, totalItems: 0, totalItemsPerPage: 30 });
    const [filters, setFilters] = useState(emptyFilters);
    const [applied, setApplied] = useState(emptyFilters);
    const [page, setPage] = useState(1);
    const [editor, setEditor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const params = new URLSearchParams(window.location.search);
    const roleName = state.account?.role?.name ?? '';
    const permissions = state.account?.role?.permissions ?? [];
    const ownEmployeeId = roleName && isSelfScoped() ? state.account?.employee?.id || '' : '';

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            let departmentName = '';
            let officeName = '';
            if (applied.department) {
                const [department, office] = applied.department.split(' - ');
                departmentName = (department || '').trim();
                officeName = (office || '').trim();
            }

            const query = new URLSearchParams({
                pageNumber: String(page),
                name: applied.name,
                department: departmentName,
                office: officeName,
                day: applied.date,
                id: ownEmployeeId,
            });
            const response = await fetch(`${BASE_URL}checks?${query.toString()}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('LOAD_FAILED');
            setRecords(data.result || []);
            setPageInfo(data.page || { currentPage: page, totalItems: 0, totalItemsPerPage: 30 });
        } catch {
            setError(t('records.loadError'));
        } finally {
            setLoading(false);
        }
    }, [applied, ownEmployeeId, page, state.user, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        (async () => {
            checkRole(permissions, 'ATTD_VIEW', true);
            setStructures((await getStructures(state.user)) || []);
            setPage(Number(params.get('page')) || 1);
        })();
    }, [state.isAuthenticated, state.loading]);

    useEffect(() => {
        if (state.isAuthenticated && !state.loading) load();
    }, [load, state.isAuthenticated, state.loading]);

    const submitFilters = (event) => {
        event.preventDefault();
        setPage(1);
        setApplied({ ...filters });
    };

    const clearFilters = () => {
        setFilters(emptyFilters);
        setApplied(emptyFilters);
        setPage(1);
    };

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            const response = await fetch(`${BASE_URL}checks?id=${encodeURIComponent(confirmTarget)}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('DELETE_FAILED');
            setConfirmTarget(null);
            toast.success(t('records.deleted'));
            await load();
        } catch {
            toast.error(t('records.deleteError'));
        } finally {
            setDeleting(false);
        }
    };

    const canEdit = checkRole(permissions, 'ATTD_EDIT');
    const canDelete = checkRole(permissions, 'ATTD_DELETE');
    const canCreate = checkRole(permissions, 'ATTD_ADD');
    const totalItems = Number(pageInfo.totalItems) || 0;
    const perPage = Number(pageInfo.totalItemsPerPage) || 30;
    const checkIns = records.filter((item) => Number(item.type) !== 1).length;
    const checkOuts = records.length - checkIns;
    const employeeCount = new Set(records.map((item) => item.employee?.id)).size;

    const openCreate = () => setEditor({ mode: 'create', title: t('form.titleCreate') });
    const openEdit = (item) => setEditor({ mode: 'edit', itemId: item.id, title: t('form.titleEdit') });

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('records.title')}
                description={t('records.subtitle')}
                actions={
                    <>
                        {canCreate && (
                            <button type="button" className={cx('btnPrimary')} onClick={openCreate}>
                                <i className="fas fa-plus" aria-hidden="true" />{t('records.new')}
                            </button>
                        )}
                        <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}>
                            <i className="fas fa-rotate" aria-hidden="true" />{t('records.refresh')}
                        </button>
                    </>
                }
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.total.label')} value={records.length} detail={t('metrics.total.detail')} icon="fas fa-clipboard-list" tone="info" />
                <MetricCard label={t('metrics.checkIns.label')} value={checkIns} detail={t('metrics.checkIns.detail')} icon="fas fa-right-to-bracket" tone="success" />
                <MetricCard label={t('metrics.checkOuts.label')} value={checkOuts} detail={t('metrics.checkOuts.detail')} icon="fas fa-right-from-bracket" tone="warning" />
                <MetricCard label={t('metrics.employees.label')} value={employeeCount} detail={t('metrics.employees.detail')} icon="fas fa-users" />
            </div>

            <section className={cx('section')}>
                <form className={cx('toolbar')} onSubmit={submitFilters}>
                    <label className={cx('formField')}>
                        <span>{t('columns.employee')}</span>
                        <input type="search" value={filters.name} placeholder={t('records.searchPlaceholder')} onChange={(event) => setFilters((current) => ({ ...current, name: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('columns.date')}</span>
                        <input type="date" value={filters.date} onChange={(event) => setFilters((current) => ({ ...current, date: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('records.allDepartments')}</span>
                        <LibrarySelect value={filters.department} onChange={(event) => setFilters((current) => ({ ...current, department: event.target.value }))}>
                            <option value="">{t('records.allDepartments')}</option>
                            {structures.map((item) => (
                                <option key={item.id || item.name} value={`${item.name} - ${item.officeI?.name || ''}`}>
                                    {item.name} - {item.officeI?.name || ''}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>
                    <div className={cx('toolbarActions')}>
                        <button type="submit" className={cx('btnPrimary')}><i className="fas fa-magnifying-glass" aria-hidden="true" />{t('records.search')}</button>
                        {(applied.name || applied.date || applied.department) && (
                            <button type="button" className={cx('btnGhost')} onClick={clearFilters}><i className="fas fa-xmark" aria-hidden="true" />{t('records.clearFilters')}</button>
                        )}
                    </div>
                </form>

                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title={t('records.loadErrorTitle')} description={error} onRetry={load} />
                ) : records.length === 0 ? (
                    <EmptyState
                        title={t('records.emptyTitle')}
                        description={t('records.emptyDescription')}
                        icon="fas fa-calendar-xmark"
                        action={(applied.name || applied.date || applied.department) ? (
                            <button type="button" className={cx('btnSecondary')} onClick={clearFilters}>{t('records.clearFilters')}</button>
                        ) : null}
                    />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.no')}</th>
                                        <th>{t('columns.employee')}</th>
                                        <th>{t('columns.department')}</th>
                                        <th>{t('columns.date')}</th>
                                        <th>{t('columns.time')}</th>
                                        <th>{t('columns.type')}</th>
                                        <th>{t('columns.note')}</th>
                                        {(canEdit || canDelete) && <th className={cx('actionsHead')}>{t('columns.actions')}</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {records.map((item, index) => (
                                        <tr key={item.id || index}>
                                            <td>{(Number(pageInfo.currentPage || page) - 1) * perPage + index + 1}</td>
                                            <td><strong>{item.employee?.name || '—'}</strong></td>
                                            <td>{item.employee?.department?.name ? `${item.employee.department.name} - ${item.employee.department.officeI?.name || ''}` : '—'}</td>
                                            <td>{item.date}</td>
                                            <td>{item.time}</td>
                                            <td>
                                                <StatusBadge status={Number(item.type) === 1 ? 'On Leave' : 'Present'}>
                                                    {Number(item.type) === 1 ? t('types.checkOut') : t('types.checkIn')}
                                                </StatusBadge>
                                            </td>
                                            <td>{item.reason || '—'}</td>
                                            {(canEdit || canDelete) && (
                                                <td>
                                                    <div className={cx('tableActions')}>
                                                        {canEdit && (
                                                            <button type="button" className={cx('tableAction')} onClick={() => openEdit(item)} aria-label={t('form.titleEdit')}>
                                                                <i className="fas fa-pen" aria-hidden="true" />
                                                            </button>
                                                        )}
                                                        {canDelete && (
                                                            <button type="button" className={cx('tableAction')} onClick={() => setConfirmTarget(item.id)} aria-label={t('records.confirmDelete')}>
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
                                            <span>{item.date} · {item.time}</span>
                                        </div>
                                        <StatusBadge status={Number(item.type) === 1 ? 'On Leave' : 'Present'}>
                                            {Number(item.type) === 1 ? t('types.checkOut') : t('types.checkIn')}
                                        </StatusBadge>
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('columns.department')}</dt><dd>{item.employee?.department?.name || '—'}</dd></div>
                                        <div><dt>{t('columns.note')}</dt><dd>{item.reason || '—'}</dd></div>
                                    </dl>
                                    {(canEdit || canDelete) && (
                                        <div className={cx('entityCardActions')}>
                                            {canEdit && <button type="button" className={cx('btnSecondary', 'btnSm')} onClick={() => openEdit(item)}><i className="fas fa-pen" aria-hidden="true" />{t('form.titleEdit')}</button>}
                                            {canDelete && <button type="button" className={cx('btnDanger', 'btnSm')} onClick={() => setConfirmTarget(item.id)}><i className="fas fa-trash-can" aria-hidden="true" />{t('records.delete')}</button>}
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

            <Modal
                open={Boolean(editor)}
                size="lg"
                title={editor?.title || t('form.titleCreate')}
                onClose={() => { setEditor(null); load(); }}
            >
                {editor && (
                    <Create
                        key={`${editor.mode}-${editor.itemId || 'new'}`}
                        mode={editor.mode}
                        itemId={editor.itemId}
                        inModal
                        onDone={() => { setEditor(null); load(); }}
                    />
                )}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={t('records.delete')}
                message={t('records.confirmDelete')}
                confirmLabel={t('records.delete')}
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </div>
    );
}

export default Checks;
