import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, SearchField, StatusBadge } from '../common/ui';
import { allowedTransitions, notifyWorkflowError } from '../common/workflow';
import { getRoleProfile } from '../dashboard/roleProfile';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);
const emptyForm = { employeeId: '', category: 'HR Document', title: '', priority: 'Medium' };

const STATUS_VALUES = ['Open', 'In Progress', 'Resolved', 'Closed'];
const CATEGORY_VALUES = ['HR Document', 'IT Support', 'Payroll', 'Benefits'];
const PRIORITY_VALUES = ['Low', 'Medium', 'High'];
const statusKey = { Open: 'open', 'In Progress': 'inProgress', Resolved: 'resolved', Closed: 'closed' };
const categoryKey = { 'HR Document': 'hrDocument', 'IT Support': 'itSupport', Payroll: 'payroll', Benefits: 'benefits' };
const priorityKey = { Low: 'low', Medium: 'medium', High: 'high' };

export default function HrRequests() {
    const { t } = useTranslation(['hrRequests', 'translation']);
    const statusLabel = (status) => t(`statuses.${statusKey[status] || 'open'}`, { defaultValue: status });
    const categoryLabel = (category) => t(`categories.${categoryKey[category] || 'hrDocument'}`, { defaultValue: category });
    const priorityLabel = (priority) => t(`priorities.${priorityKey[priority] || 'medium'}`, { defaultValue: priority });
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const permissions = state.account?.role?.permissions || [];
    const profile = getRoleProfile(permissions);
    const isEmployeeExperience = profile === 'employee';
    const scopedEmployeeId = isEmployeeExperience ? (state.account?.employee?.id || '') : '';
    const canManage = checkRolePermission(permissions, ['USER_ADD', 'EMP_ADD', 'REQ_APPROVALS', 'LEAVE_APPROVE']);

    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState({ search: '', status: '', category: '' });
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [submitting, setSubmitting] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [result, directory] = await Promise.all([
                hrmService.getHrRequests({ ...filters, employeeId: scopedEmployeeId, page, pageSize }),
                isEmployeeExperience ? Promise.resolve({ items: state.account?.employee ? [state.account.employee] : [], allItems: state.account?.employee ? [state.account.employee] : [] }) : hrmService.getEmployeeDirectory({ pageSize: 100 }),
            ]);
            setItems(result.items || []);
            setPagination({ page: result.page, totalPages: result.totalPages, total: result.total, from: result.from, to: result.to, pageSize: result.pageSize });
            setEmployees(directory.allItems || directory.items || []);
        } catch {
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [filters, isEmployeeExperience, page, pageSize, scopedEmployeeId, state.account?.employee, t]);

    useEffect(() => {
        if (!state.isAuthenticated) { redirectLogin(); return; }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const submit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        try {
            await hrmService.createHrRequest({ ...form, employeeId: isEmployeeExperience ? scopedEmployeeId : form.employeeId });
            toast.success(t('toasts.submitted'));
            setModalOpen(false);
            setForm(emptyForm);
            await load();
        } catch {
            toast.error(t('toasts.submitError'));
        } finally {
            setSubmitting(false);
        }
    };

    const updateStatus = async (id, status) => {
        try {
            await hrmService.updateHrRequestStatus(id, status);
            toast.success(t('toasts.updated'));
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.updateError', t);
        }
    };

    if (loading) return <div className={cx('hrmPage')}><PageHeader eyebrow={t('eyebrow')} title={t('title')} /><section className={cx('section')}><LoadingState rows={6} /></section></div>;
    if (error) return <div className={cx('hrmPage')}><PageHeader eyebrow={t('eyebrow')} title={t('title')} /><section className={cx('section')}><ErrorState title={t('errors.loadTitle')} description={error} onRetry={load} /></section></div>;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" />{t('actions.new')}</button>} />
            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.total')} value={pagination.total} detail={t('metrics.totalDetail')} icon="fas fa-headset" />
            </div>
            <section className={cx('section')}>
                <div className={cx('toolbar')}>
                    <SearchField value={filters.search} onChange={(value) => { setFilters((c) => ({ ...c, search: value })); setPage(1); }} placeholder={t('toolbar.searchPlaceholder')} />
                    <label className={cx('selectField')}>
                        <span>{t('toolbar.status')}</span>
                        <LibrarySelect value={filters.status} onChange={(e) => { setFilters((c) => ({ ...c, status: e.target.value })); setPage(1); }}>
                            <option value="">{t('toolbar.allStatuses')}</option>
                            {STATUS_VALUES.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
                        </LibrarySelect>
                    </label>
                </div>
                {items.length === 0 ? <EmptyState title={t('empty.title')} description={t('empty.description')} icon="fas fa-headset" /> : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>{t('columns.employee')}</th><th>{t('columns.category')}</th><th>{t('columns.title')}</th><th>{t('columns.priority')}</th><th>{t('columns.status')}</th><th>{t('columns.submitted')}</th>{canManage && <th>{t('columns.actions')}</th>}</tr></thead>
                                <tbody>
                                    {items.map((item) => (
                                        <tr key={item.id}>
                                            <td>{item.employeeName}</td><td>{categoryLabel(item.category)}</td><td>{item.title}</td><td>{priorityLabel(item.priority)}</td><td><StatusBadge status={item.status}>{statusLabel(item.status)}</StatusBadge></td><td>{item.submitted}</td>
                                            {canManage && (
                                                <td>
                                                    <div className={cx('tableActions')}>
                                                        {allowedTransitions('hrRequest', item.status).map((status) => (
                                                            <button type="button" className={cx('btnSecondary')} key={status} onClick={() => updateStatus(item.id, status)}>{statusLabel(status)}</button>
                                                        ))}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className={cx('cardList', 'mobileOnly')}>
                            {items.map((item) => (
                                <article className={cx('entityCard')} key={item.id}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.title}</strong>
                                            <span>{item.employeeName} · {categoryLabel(item.category)}</span>
                                        </div>
                                        <StatusBadge status={item.status}>{statusLabel(item.status)}</StatusBadge>
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('columns.priority')}</dt><dd>{priorityLabel(item.priority)}</dd></div>
                                        <div><dt>{t('columns.submitted')}</dt><dd>{item.submitted}</dd></div>
                                    </dl>
                                    {canManage && allowedTransitions('hrRequest', item.status).length > 0 && (
                                        <div className={cx('entityCardActions')}>
                                            {allowedTransitions('hrRequest', item.status).map((status) => (
                                                <button type="button" className={cx('btnPrimary')} key={status} onClick={() => updateStatus(item.id, status)}><i className="fas fa-check" aria-hidden="true" />{statusLabel(status)}</button>
                                            ))}
                                        </div>
                                    )}
                                </article>
                            ))}
                        </div>
                        <PaginationBar page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} from={pagination.from} to={pagination.to} pageSize={pagination.pageSize} onPageChange={setPage} onPageSizeChange={(v) => { setPageSize(v); setPage(1); }} />
                    </>
                )}
            </section>
            <Modal open={modalOpen} title={t('modal.title')} onClose={() => setModalOpen(false)}>
                <form onSubmit={submit} className={cx('formGrid')}>
                    {!isEmployeeExperience && (
                        <label className={cx('formField')}><span>{t('form.employee')}</span><LibrarySelect name="employeeId" value={form.employeeId} onChange={(e) => setForm((c) => ({ ...c, employeeId: e.target.value }))}><option value="">{t('form.selectEmployee')}</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</LibrarySelect></label>
                    )}
                    <label className={cx('formField')}><span>{t('form.category')}</span><LibrarySelect name="category" value={form.category} onChange={(e) => setForm((c) => ({ ...c, category: e.target.value }))}>{CATEGORY_VALUES.map((category) => <option key={category} value={category}>{categoryLabel(category)}</option>)}</LibrarySelect></label>
                    <label className={cx('formField', 'formFieldFull')}><span>{t('form.title')}</span><input name="title" value={form.title} onChange={(e) => setForm((c) => ({ ...c, title: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.priority')}</span><LibrarySelect name="priority" value={form.priority} onChange={(e) => setForm((c) => ({ ...c, priority: e.target.value }))}>{PRIORITY_VALUES.map((priority) => <option key={priority} value={priority}>{priorityLabel(priority)}</option>)}</LibrarySelect></label>
                    <div className={cx('formActions')}><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" />}{t('actions.submit')}</button></div>
                </form>
            </Modal>
        </div>
    );
}
