import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, SearchField, StatusBadge } from '../common/ui';
import { notifyWorkflowError } from '../common/workflow';
import { getRoleProfile } from '../dashboard/roleProfile';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

const emptyForm = { employeeId: '', date: '', startTime: '18:00', endTime: '21:00', hours: 3, reason: '' };

export default function Overtime() {
    const { t } = useTranslation(['overtime', 'translation']);
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const permissions = state.account?.role?.permissions || [];
    const profile = getRoleProfile(permissions);
    const isEmployeeExperience = profile === 'employee';
    const scopedEmployeeId = isEmployeeExperience ? (state.account?.employee?.id || '') : '';

    const canApprove = checkRolePermission(permissions, ['REQ_APPROVALS', 'LEAVE_APPROVE', 'ADV_APPROVALS', 'USER_ADD', 'EMP_ADD']);

    const [requests, setRequests] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [summary, setSummary] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState({ search: '', status: '' });
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [decisionTarget, setDecisionTarget] = useState(null);
    const [decisionStatus, setDecisionStatus] = useState('Approved');
    const [decisionLoading, setDecisionLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [requestResult, summaryResult, directory] = await Promise.all([
                hrmService.getOvertimeRequests({ ...filters, employeeId: scopedEmployeeId, page, pageSize }),
                hrmService.getOvertimeSummary(),
                isEmployeeExperience ? Promise.resolve({ items: state.account?.employee ? [state.account.employee] : [], allItems: state.account?.employee ? [state.account.employee] : [] }) : hrmService.getEmployeeDirectory({ pageSize: 100 }),
            ]);
            setRequests(requestResult.items || []);
            setPagination({ page: requestResult.page, totalPages: requestResult.totalPages, total: requestResult.total, from: requestResult.from, to: requestResult.to, pageSize: requestResult.pageSize });
            setSummary(summaryResult);
            setEmployees(directory.allItems || directory.items || []);
        } catch (loadError) {
            setError(t('states.loadError'));
        } finally {
            setLoading(false);
        }
    }, [filters, isEmployeeExperience, page, pageSize, scopedEmployeeId, state.account?.employee, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const setFilter = (name, value) => {
        setFilters((current) => ({ ...current, [name]: value }));
        setPage(1);
    };

    const openCreate = () => {
        setForm({ ...emptyForm, employeeId: isEmployeeExperience ? scopedEmployeeId : (employees[0]?.id || '') });
        setFormErrors({});
        setModalOpen(true);
    };

    const updateForm = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
        setFormErrors((current) => ({ ...current, [name]: '' }));
    };

    const submitRequest = async (event) => {
        event.preventDefault();
        const errors = {};
        if (!form.employeeId) errors.employeeId = t('validation.selectEmployee');
        if (!form.date) errors.date = t('validation.dateRequired');
        if (!form.startTime) errors.startTime = t('validation.startTimeRequired');
        if (!form.endTime) errors.endTime = t('validation.endTimeRequired');
        if (Number(form.hours) < 0.5) errors.hours = t('validation.hoursMinimum');
        setFormErrors(errors);
        if (Object.keys(errors).length) return;

        setSubmitting(true);
        try {
            await hrmService.createOvertimeRequest(form);
            toast.success(t('toasts.submitted'));
            setModalOpen(false);
            await load();
        } catch {
            toast.error(t('toasts.submitError'));
        } finally {
            setSubmitting(false);
        }
    };

    const openDecision = (request, status) => {
        setDecisionTarget(request);
        setDecisionStatus(status);
    };

    const submitDecision = async () => {
        if (!decisionTarget) return;
        setDecisionLoading(true);
        try {
            await hrmService.updateOvertimeStatus(decisionTarget.id, decisionStatus, state.account?.employee?.name || state.account?.username);
            toast.success(decisionStatus === 'Approved' ? t('toasts.approved') : t('toasts.rejected'));
            setDecisionTarget(null);
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.decisionError');
        } finally {
            setDecisionLoading(false);
        }
    };

    const activeFilters = Object.values(filters).filter(Boolean).length;

    if (loading) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('loadingDescription')} />
                <section className={cx('section')}><LoadingState rows={6} /></section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('loadingDescription')} />
                <section className={cx('section')}><ErrorState title={t('states.loadErrorTitle')} description={error} onRetry={load} /></section>
            </div>
        );
    }

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('pageDescription')}
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />{t('actions.refresh')}</button>}
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.pending.label')} value={summary?.pending ?? '-'} detail={t('metrics.pending.detail')} icon="fas fa-hourglass-half" tone="warning" />
                <MetricCard label={t('metrics.approved.label')} value={summary?.approved ?? '-'} detail={t('metrics.approved.detail')} icon="fas fa-check" tone="success" />
                <MetricCard label={t('metrics.rejected.label')} value={summary?.rejected ?? '-'} detail={t('metrics.rejected.detail')} icon="fas fa-xmark" tone="danger" />
                <MetricCard label={t('metrics.approvedHours.label')} value={summary?.totalHours ?? '-'} detail={t('metrics.approvedHours.detail')} icon="fas fa-business-time" tone="info" />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('requests.title')}</h2>
                        <p>{t('requests.description')}</p>
                    </div>
                    <button type="button" className={cx('btnPrimary')} onClick={openCreate}>
                        <i className="fas fa-plus" aria-hidden="true" />{t('actions.newRequest')}
                    </button>
                </div>

                <div className={cx('toolbar')}>
                    <SearchField value={filters.search} onChange={(value) => setFilter('search', value)} placeholder={t('filters.searchPlaceholder')} />
                    <label className={cx('selectField')}>
                        <span>{t('filters.status')}</span>
                        <LibrarySelect value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                            <option value="">{t('filters.allStatuses')}</option>
                            {[
                                { value: 'Pending', key: 'pending' },
                                { value: 'Approved', key: 'approved' },
                                { value: 'Rejected', key: 'rejected' },
                            ].map((item) => <option key={item.value} value={item.value}>{t(`status.${item.key}`)}</option>)}
                        </LibrarySelect>
                    </label>
                    {activeFilters > 0 && (
                        <div className={cx('toolbarActions')}>
                            <button type="button" className={cx('btnGhost')} onClick={() => { setFilters({ search: '', status: '' }); setPage(1); }}>
                                <i className="fas fa-xmark" aria-hidden="true" />{t('actions.clearFilters')}
                            </button>
                        </div>
                    )}
                </div>

                {requests.length === 0 ? (
                    <EmptyState title={t('states.emptyTitle')} description={t('states.emptyDescription')} icon="fas fa-business-time" />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.employee')}</th>
                                        <th>{t('columns.department')}</th>
                                        <th>{t('columns.date')}</th>
                                        <th>{t('columns.time')}</th>
                                        <th>{t('columns.hours')}</th>
                                        <th>{t('columns.reason')}</th>
                                        <th>{t('columns.status')}</th>
                                        {canApprove && <th>{t('columns.actions')}</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {requests.map((item) => (
                                        <tr key={item.id}>
                                            <td>{item.employeeName}</td>
                                            <td>{item.department}</td>
                                            <td>{item.date}</td>
                                            <td>{item.startTime} - {item.endTime}</td>
                                            <td>{item.hours}</td>
                                            <td>{item.reason}</td>
                                            <td><StatusBadge status={item.status} /></td>
                                            {canApprove && (
                                                <td>
                                                    {item.status === 'Pending' && (
                                                        <div className={cx('tableActions')}>
                                                            <button type="button" className={cx('btnSecondary')} onClick={() => openDecision(item, 'Approved')}>{t('actions.approve')}</button>
                                                            <button type="button" className={cx('btnDangerSolid')} onClick={() => openDecision(item, 'Rejected')}>{t('actions.reject')}</button>
                                                        </div>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className={cx('cardList', 'mobileOnly')}>
                            {requests.map((item) => (
                                <article className={cx('entityCard')} key={item.id}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.employeeName}</strong>
                                            <span>{item.department} · {t('requests.hoursSuffix', { hours: item.hours })}</span>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('cards.date')}</dt><dd>{item.date}</dd></div>
                                        <div><dt>{t('cards.time')}</dt><dd>{item.startTime} – {item.endTime}</dd></div>
                                        <div><dt>{t('cards.reason')}</dt><dd>{item.reason}</dd></div>
                                    </dl>
                                    {canApprove && item.status === 'Pending' && (
                                        <div className={cx('entityCardActions')}>
                                            <button type="button" className={cx('btnPrimary')} onClick={() => openDecision(item, 'Approved')}><i className="fas fa-check" aria-hidden="true" />{t('actions.approve')}</button>
                                            <button type="button" className={cx('btnDanger')} onClick={() => openDecision(item, 'Rejected')}><i className="fas fa-xmark" aria-hidden="true" />{t('actions.reject')}</button>
                                        </div>
                                    )}
                                </article>
                            ))}
                        </div>
                        <PaginationBar page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} from={pagination.from} to={pagination.to} pageSize={pagination.pageSize} onPageChange={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1); }} />
                    </>
                )}
            </section>

            <Modal open={modalOpen} title={t('modal.title')} description={t('modal.description')} onClose={() => setModalOpen(false)} size="md">
                <form onSubmit={submitRequest} className={cx('formGrid')}>
                    {!isEmployeeExperience && (
                        <label className={cx('formField')}>
                            <span>{t('modal.employee')}</span>
                            <LibrarySelect name="employeeId" value={form.employeeId} onChange={updateForm}>
                                <option value="">{t('modal.selectEmployee')}</option>
                                {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                            </LibrarySelect>
                            {formErrors.employeeId && <p className={cx('formError')}>{formErrors.employeeId}</p>}                        </label>
                    )}
                    <label className={cx('formField')}>
                        <span>{t('modal.date')}</span>
                        <input type="date" name="date" value={form.date} onChange={updateForm} />
                        {formErrors.date && <p className={cx('formError')}>{formErrors.date}</p>}
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('modal.startTime')}</span>
                        <input type="time" name="startTime" value={form.startTime} onChange={updateForm} />
                        {formErrors.startTime && <p className={cx('formError')}>{formErrors.startTime}</p>}
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('modal.endTime')}</span>
                        <input type="time" name="endTime" value={form.endTime} onChange={updateForm} />
                        {formErrors.endTime && <p className={cx('formError')}>{formErrors.endTime}</p>}
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('modal.hours')}</span>
                        <input type="number" step="0.5" name="hours" value={form.hours} onChange={updateForm} />
                        {formErrors.hours && <p className={cx('formError')}>{formErrors.hours}</p>}
                    </label>
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>{t('modal.reason')}</span>
                        <textarea name="reason" value={form.reason} onChange={updateForm} rows={3} />
                    </label>
                    <div className={cx('formActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button>
                        <button type="submit" className={cx('btnPrimary')} disabled={submitting}>
                            {submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            {t('actions.submitRequest')}
                        </button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(decisionTarget)}
                title={decisionStatus === 'Approved' ? t('confirm.approveTitle') : t('confirm.rejectTitle')}
                message={decisionTarget ? t('confirm.message', { status: decisionStatus === 'Approved' ? t('confirm.approveLabel') : t('confirm.rejectLabel'), name: decisionTarget.employeeName }) : ''}
                confirmLabel={decisionStatus === 'Approved' ? t('confirm.approveLabel') : t('confirm.rejectLabel')}
                tone={decisionStatus === 'Approved' ? 'primary' : 'danger'}
                loading={decisionLoading}
                onConfirm={submitDecision}
                onClose={() => setDecisionTarget(null)}
            />
        </div>
    );
}
