import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, SearchField, StatusBadge } from '../common/ui';
import { allowedTransitions, notifyWorkflowError } from '../common/workflow';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

/* Current month in `YYYY-MM` (local time), so a new run always starts from
   today's month instead of a hard-coded date. */
const currentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

/* Payroll amounts are stored without a currency symbol; present them with
   thousand separators so large totals stay readable. */
const formatAmount = (value) => (Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-US') : value);

const emptyForm = () => ({ month: currentMonth(), department: 'All', totalAmount: 0, status: 'Draft' });

const STATUS_VALUES = ['Draft', 'Approved', 'Paid', 'Cancelled'];
const statusKey = { Draft: 'draft', Approved: 'approved', Paid: 'paid', Cancelled: 'cancelled' };

export default function PayrollRuns() {
    const { state, redirectLogin } = useAuth();
    const { t } = useTranslation(['payrollRuns', 'translation']);
    const statusLabel = (status) => t(`statuses.${statusKey[status] || 'draft'}`, { defaultValue: status });
    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [filters, setFilters] = useState({ search: '', status: '' });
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
            const result = await hrmService.getPayrollRuns({ ...filters, page, pageSize });
            setItems(result.items || []);
            setPagination({ page: result.page, totalPages: result.totalPages, total: result.total, from: result.from, to: result.to, pageSize: result.pageSize });
        } catch {
            setError('errors.load');
        } finally {
            setLoading(false);
        }
    }, [filters, page, pageSize]);

    useEffect(() => {
        if (!state.isAuthenticated) { redirectLogin(); return; }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const submit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        try {
            await hrmService.createPayrollRun(form);
            toast.success(t('toasts.created'));
            setModalOpen(false);
            setForm(emptyForm);
            await load();
        } catch (error) {
            toast.error(error?.message || t('toasts.createFailed'));
        } finally {
            setSubmitting(false);
        }
    };

    const updateStatus = async (id, status) => {
        try {
            await hrmService.updatePayrollRunStatus(id, status);
            toast.success(t('toasts.updated', { status: statusLabel(status) }));
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.updateFailed', t);
        }
    };

    if (loading) return <div className={cx('hrmPage')}><PageHeader eyebrow={t('eyebrow')} title={t('title')} /><section className={cx('section')}><LoadingState rows={6} /></section></div>;
    if (error) return <div className={cx('hrmPage')}><PageHeader eyebrow={t('eyebrow')} title={t('title')} /><section className={cx('section')}><ErrorState title={t('states.errorTitle')} description={t(error)} onRetry={load} /></section></div>;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" />{t('actions.newRun')}</button>} />
            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.totalRuns')} value={pagination.total} detail={t('metrics.totalRunsDetail')} icon="fas fa-file-invoice-dollar" />
            </div>
            <section className={cx('section')}>
                <div className={cx('toolbar')}>
                    <SearchField value={filters.search} onChange={(value) => { setFilters((c) => ({ ...c, search: value })); setPage(1); }} placeholder={t('searchPlaceholder')} />
                    <label className={cx('selectField')}>
                        <span>{t('filters.status')}</span>
                        <LibrarySelect value={filters.status} onChange={(e) => { setFilters((c) => ({ ...c, status: e.target.value })); setPage(1); }}>
                            <option value="">{t('filters.allStatuses')}</option>
                            {STATUS_VALUES.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
                        </LibrarySelect>
                    </label>
                </div>
                {items.length === 0 ? <EmptyState title={t('states.emptyTitle')} description={t('states.emptyDescription')} icon="fas fa-file-invoice-dollar" /> : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>{t('columns.month')}</th><th>{t('columns.department')}</th><th>{t('columns.totalAmount')}</th><th>{t('columns.status')}</th><th>{t('columns.created')}</th><th>{t('columns.actions')}</th></tr></thead>
                                <tbody>
                                    {items.map((item) => (
                                        <tr key={item.id}>
                                            <td>{item.month}</td><td>{item.department}</td><td>{formatAmount(item.totalAmount)}</td>
                                            <td><StatusBadge status={item.status}>{statusLabel(item.status)}</StatusBadge></td><td>{item.createdAt}</td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    {allowedTransitions('payrollRun', item.status).map((status) => (
                                                        <button type="button" className={cx('btnSecondary')} key={status} onClick={() => updateStatus(item.id, status)}>{statusLabel(status)}</button>
                                                    ))}
                                                </div>
                                            </td>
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
                                            <strong>{item.month}</strong>
                                            <span>{item.department}</span>
                                        </div>
                                        <StatusBadge status={item.status}>{statusLabel(item.status)}</StatusBadge>
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('columns.totalAmount')}</dt><dd>{formatAmount(item.totalAmount)}</dd></div>
                                        <div><dt>{t('columns.created')}</dt><dd>{item.createdAt}</dd></div>
                                    </dl>
                                    {allowedTransitions('payrollRun', item.status).length > 0 && (
                                        <div className={cx('entityCardActions')}>
                                            {allowedTransitions('payrollRun', item.status).map((status) => (
                                                <button type="button" className={cx('btnPrimary')} key={status} onClick={() => updateStatus(item.id, status)}>{statusLabel(status)}</button>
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
                    <label className={cx('formField')}><span>{t('form.month')}</span><input type="month" name="month" value={form.month} onChange={(e) => setForm((c) => ({ ...c, month: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.department')}</span><input name="department" value={form.department} onChange={(e) => setForm((c) => ({ ...c, department: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.totalAmount')}</span><input type="number" name="totalAmount" value={form.totalAmount} onChange={(e) => setForm((c) => ({ ...c, totalAmount: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.status')}</span><LibrarySelect name="status" value={form.status} onChange={(e) => setForm((c) => ({ ...c, status: e.target.value }))}><option value="Draft">{t('statuses.draft')}</option><option value="Completed">{t('statuses.completed')}</option></LibrarySelect></label>
                    <div className={cx('formActions')}><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" />}{t('actions.create')}</button></div>
                </form>
            </Modal>
        </div>
    );
}
