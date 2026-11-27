import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, StatusBadge } from '../common/ui';
import { allowedTransitions, notifyWorkflowError } from '../common/workflow';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);
const emptyForm = { employeeId: '', task: '', owner: 'HR', status: 'Pending', dueDate: '' };

export default function Onboarding() {
    const { t } = useTranslation(['onboarding', 'translation']);
    const { state, redirectLogin } = useAuth();
    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [employees, setEmployees] = useState([]);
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
                hrmService.getOnboardingTasks({ page, pageSize }),
                hrmService.getEmployeeDirectory({ pageSize: 100 }),
            ]);
            setItems(result.items || []);
            setPagination({ page: result.page, totalPages: result.totalPages, total: result.total, from: result.from, to: result.to, pageSize: result.pageSize });
            setEmployees(directory.allItems || directory.items || []);
        } catch {
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [page, pageSize, t]);

    useEffect(() => {
        if (!state.isAuthenticated) { redirectLogin(); return; }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const submit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        try {
            await hrmService.createOnboardingTask(form);
            toast.success(t('toasts.created'));
            setModalOpen(false);
            setForm(emptyForm);
            await load();
        } catch {
            toast.error(t('toasts.createError'));
        } finally {
            setSubmitting(false);
        }
    };

    const updateStatus = async (id, status) => {
        try {
            await hrmService.updateOnboardingStatus(id, status);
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
                <MetricCard label={t('metrics.total')} value={pagination.total} detail={t('metrics.totalDetail')} icon="fas fa-list-check" />
            </div>
            <section className={cx('section')}>
                {items.length === 0 ? <EmptyState title={t('empty.title')} description={t('empty.description')} icon="fas fa-user-plus" /> : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>{t('columns.employee')}</th><th>{t('columns.task')}</th><th>{t('columns.owner')}</th><th>{t('columns.dueDate')}</th><th>{t('columns.status')}</th><th>{t('columns.actions')}</th></tr></thead>
                                <tbody>
                                    {items.map((item) => (
                                        <tr key={item.id}>
                                            <td>{item.employeeName}</td><td>{item.task}</td><td>{item.owner}</td><td>{item.dueDate}</td><td><StatusBadge status={item.status} /></td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    {allowedTransitions('onboarding', item.status).map((status) => (
                                                        <button type="button" className={cx('btnSecondary')} key={status} onClick={() => updateStatus(item.id, status)}>{status}</button>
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
                                            <strong>{item.employeeName}</strong>
                                            <span>{item.task}</span>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('columns.owner')}</dt><dd>{item.owner}</dd></div>
                                        <div><dt>{t('columns.dueDate')}</dt><dd>{item.dueDate}</dd></div>
                                    </dl>
                                    {allowedTransitions('onboarding', item.status).length > 0 && (
                                        <div className={cx('entityCardActions')}>
                                            {allowedTransitions('onboarding', item.status).map((status) => (
                                                <button type="button" className={cx('btnPrimary')} key={status} onClick={() => updateStatus(item.id, status)}><i className="fas fa-check" aria-hidden="true" />{status}</button>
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
                    <label className={cx('formField')}><span>{t('form.employee')}</span><LibrarySelect name="employeeId" value={form.employeeId} onChange={(e) => setForm((c) => ({ ...c, employeeId: e.target.value }))}><option value="">{t('form.selectEmployee')}</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</LibrarySelect></label>
                    <label className={cx('formField', 'formFieldFull')}><span>{t('form.task')}</span><input name="task" value={form.task} onChange={(e) => setForm((c) => ({ ...c, task: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.owner')}</span><input name="owner" value={form.owner} onChange={(e) => setForm((c) => ({ ...c, owner: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.dueDate')}</span><input type="date" name="dueDate" value={form.dueDate} onChange={(e) => setForm((c) => ({ ...c, dueDate: e.target.value }))} /></label>
                    <div className={cx('formActions')}><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" />}{t('actions.create')}</button></div>
                </form>
            </Modal>
        </div>
    );
}