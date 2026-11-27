import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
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
            setError('Unable to load overtime data. Please try again.');
        } finally {
            setLoading(false);
        }
    }, [filters, isEmployeeExperience, page, pageSize, scopedEmployeeId, state.account?.employee]);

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
        if (!form.employeeId) errors.employeeId = 'Select an employee.';
        if (!form.date) errors.date = 'Date is required.';
        if (!form.startTime) errors.startTime = 'Start time is required.';
        if (!form.endTime) errors.endTime = 'End time is required.';
        if (Number(form.hours) < 0.5) errors.hours = 'Hours must be at least 0.5.';
        setFormErrors(errors);
        if (Object.keys(errors).length) return;

        setSubmitting(true);
        try {
            await hrmService.createOvertimeRequest(form);
            toast.success('Overtime request submitted.');
            setModalOpen(false);
            await load();
        } catch {
            toast.error('Unable to submit overtime request.');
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
            toast.success(`Overtime request ${decisionStatus.toLowerCase()}.`);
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
                <PageHeader eyebrow="Time" title="Overtime" description="Track and approve overtime requests." />
                <section className={cx('section')}><LoadingState rows={6} /></section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow="Time" title="Overtime" description="Track and approve overtime requests." />
                <section className={cx('section')}><ErrorState title="Unable to load overtime" description={error} onRetry={load} /></section>
            </div>
        );
    }

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow="Time"
                title="Overtime management"
                description="Submit, track and approve overtime requests."
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />Refresh</button>}
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label="Pending" value={summary?.pending ?? '-'} detail="Awaiting approval" icon="fas fa-hourglass-half" tone="warning" />
                <MetricCard label="Approved" value={summary?.approved ?? '-'} detail="Approved requests" icon="fas fa-check" tone="success" />
                <MetricCard label="Rejected" value={summary?.rejected ?? '-'} detail="Rejected requests" icon="fas fa-xmark" tone="danger" />
                <MetricCard label="Approved hours" value={summary?.totalHours ?? '-'} detail="Total approved overtime" icon="fas fa-business-time" tone="info" />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>Overtime requests</h2>
                        <p>Filter by status or search by employee, department or reason.</p>
                    </div>
                    <button type="button" className={cx('btnPrimary')} onClick={openCreate}>
                        <i className="fas fa-plus" aria-hidden="true" />New request
                    </button>
                </div>

                <div className={cx('toolbar')}>
                    <SearchField value={filters.search} onChange={(value) => setFilter('search', value)} placeholder="Search overtime requests" />
                    <label className={cx('selectField')}>
                        <span>Status</span>
                        <LibrarySelect value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                            <option value="">All statuses</option>
                            {['Pending', 'Approved', 'Rejected'].map((item) => <option key={item} value={item}>{item}</option>)}
                        </LibrarySelect>
                    </label>
                    {activeFilters > 0 && (
                        <div className={cx('toolbarActions')}>
                            <button type="button" className={cx('btnGhost')} onClick={() => { setFilters({ search: '', status: '' }); setPage(1); }}>
                                <i className="fas fa-xmark" aria-hidden="true" />Clear filters
                            </button>
                        </div>
                    )}
                </div>

                {requests.length === 0 ? (
                    <EmptyState title="No overtime requests" description="No overtime requests match the selected filters." icon="fas fa-business-time" />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>Employee</th>
                                        <th>Department</th>
                                        <th>Date</th>
                                        <th>Time</th>
                                        <th>Hours</th>
                                        <th>Reason</th>
                                        <th>Status</th>
                                        {canApprove && <th>Actions</th>}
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
                                                            <button type="button" className={cx('btnSecondary')} onClick={() => openDecision(item, 'Approved')}>Approve</button>
                                                            <button type="button" className={cx('btnDangerSolid')} onClick={() => openDecision(item, 'Rejected')}>Reject</button>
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
                                            <span>{item.department} · {item.hours}h overtime</span>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>Date</dt><dd>{item.date}</dd></div>
                                        <div><dt>Time</dt><dd>{item.startTime} – {item.endTime}</dd></div>
                                        <div><dt>Reason</dt><dd>{item.reason}</dd></div>
                                    </dl>
                                    {canApprove && item.status === 'Pending' && (
                                        <div className={cx('entityCardActions')}>
                                            <button type="button" className={cx('btnPrimary')} onClick={() => openDecision(item, 'Approved')}><i className="fas fa-check" aria-hidden="true" />Approve</button>
                                            <button type="button" className={cx('btnDanger')} onClick={() => openDecision(item, 'Rejected')}><i className="fas fa-xmark" aria-hidden="true" />Reject</button>
                                        </div>
                                    )}
                                </article>
                            ))}
                        </div>
                        <PaginationBar page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} from={pagination.from} to={pagination.to} pageSize={pagination.pageSize} onPageChange={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1); }} />
                    </>
                )}
            </section>

            <Modal open={modalOpen} title="New overtime request" description="Submit an overtime request for approval." onClose={() => setModalOpen(false)} size="md">
                <form onSubmit={submitRequest} className={cx('formGrid')}>
                    {!isEmployeeExperience && (
                        <label className={cx('formField')}>
                            <span>Employee</span>
                            <LibrarySelect name="employeeId" value={form.employeeId} onChange={updateForm}>
                                <option value="">Select employee</option>
                                {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                            </LibrarySelect>
                            {formErrors.employeeId && <p className={cx('formError')}>{formErrors.employeeId}</p>}                        </label>
                    )}
                    <label className={cx('formField')}>
                        <span>Date</span>
                        <input type="date" name="date" value={form.date} onChange={updateForm} />
                        {formErrors.date && <p className={cx('formError')}>{formErrors.date}</p>}
                    </label>
                    <label className={cx('formField')}>
                        <span>Start time</span>
                        <input type="time" name="startTime" value={form.startTime} onChange={updateForm} />
                        {formErrors.startTime && <p className={cx('formError')}>{formErrors.startTime}</p>}
                    </label>
                    <label className={cx('formField')}>
                        <span>End time</span>
                        <input type="time" name="endTime" value={form.endTime} onChange={updateForm} />
                        {formErrors.endTime && <p className={cx('formError')}>{formErrors.endTime}</p>}
                    </label>
                    <label className={cx('formField')}>
                        <span>Hours</span>
                        <input type="number" step="0.5" name="hours" value={form.hours} onChange={updateForm} />
                        {formErrors.hours && <p className={cx('formError')}>{formErrors.hours}</p>}
                    </label>
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>Reason</span>
                        <textarea name="reason" value={form.reason} onChange={updateForm} rows={3} />
                    </label>
                    <div className={cx('formActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>Cancel</button>
                        <button type="submit" className={cx('btnPrimary')} disabled={submitting}>
                            {submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            Submit request
                        </button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(decisionTarget)}
                title={`${decisionStatus} overtime request`}
                message={decisionTarget ? `Are you sure you want to ${decisionStatus.toLowerCase()} ${decisionTarget.employeeName}'s overtime request?` : ''}
                confirmLabel={decisionStatus}
                tone={decisionStatus === 'Approved' ? 'primary' : 'danger'}
                loading={decisionLoading}
                onConfirm={submitDecision}
                onClose={() => setDecisionTarget(null)}
            />
        </div>
    );
}
