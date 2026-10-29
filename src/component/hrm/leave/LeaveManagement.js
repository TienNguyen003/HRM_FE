import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar, ProgressBar, SearchField, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

const leaveTabs = [
    { id: 'requests', label: 'Requests', icon: 'fas fa-inbox' },
    { id: 'approvals', label: 'Approvals', icon: 'fas fa-user-check' },
    { id: 'history', label: 'History', icon: 'fas fa-clock-rotate-left' },
    { id: 'balance', label: 'Balances', icon: 'fas fa-scale-balanced' },
];

const leaveTypes = ['Annual Leave', 'Sick Leave', 'Unpaid Leave', 'Maternity Leave', 'Marriage Leave'];
const emptyRequest = { employeeId: '', type: 'Annual Leave', start: '', end: '', days: 1, reason: '' };

const timelineIcons = { done: 'fas fa-check', current: 'fas fa-spinner', upcoming: 'fas fa-circle' };

export default function LeaveManagement() {
    const { state, redirectLogin } = useAuth();
    const [tab, setTab] = useState('requests');
    const [requests, setRequests] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [summary, setSummary] = useState(null);
    const [balances, setBalances] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState({ search: '', status: '', type: '' });
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(emptyRequest);
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [decision, setDecision] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const statusFilter = tab === 'approvals' ? 'Pending' : tab === 'history' ? '' : filters.status;
            const [requestResult, summaryResult, balanceList, directory] = await Promise.all([
                hrmService.getLeaveRequests({ ...filters, status: statusFilter, page, pageSize }),
                hrmService.getLeaveSummary(),
                hrmService.getLeaveBalances(),
                hrmService.getEmployeeDirectory({ pageSize: 100 }),
            ]);
            setRequests(requestResult.items);
            setPagination({ page: requestResult.page, totalPages: requestResult.totalPages, total: requestResult.total, from: requestResult.from, to: requestResult.to, pageSize: requestResult.pageSize });
            setSummary(summaryResult);
            setBalances(balanceList);
            setEmployees(directory.allItems || directory.items);
        } catch (loadError) {
            setError('Unable to load leave data. Please try again.');
        } finally {
            setLoading(false);
        }
    }, [filters, page, pageSize, tab]);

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

    const openRequestModal = () => {
        setForm({ ...emptyRequest, employeeId: employees[0]?.id || '' });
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
        if (!form.start) errors.start = 'Start date is required.';
        if (!form.end) errors.end = 'End date is required.';
        if (form.start && form.end && form.end < form.start) errors.end = 'End date must be after the start date.';
        if (Number(form.days) < 1) errors.days = 'Days must be at least 1.';
        setFormErrors(errors);
        if (Object.keys(errors).length) return;

        setSubmitting(true);
        try {
            await hrmService.createLeaveRequest(form);
            toast.success('Leave request submitted successfully.');
            setModalOpen(false);
            await load();
        } catch (submitError) {
            toast.error('Unable to submit leave request.');
        } finally {
            setSubmitting(false);
        }
    };

    const openDetail = async (id) => {
        setDetailLoading(true);
        try {
            setDetail(await hrmService.getLeaveById(id));
        } catch (detailError) {
            toast.error('Unable to load the leave request.');
        } finally {
            setDetailLoading(false);
        }
    };

    const applyDecision = async () => {
        if (!decision) return;
        setSubmitting(true);
        try {
            await hrmService.updateLeaveStatus(decision.request.id, decision.status, 'Current manager');
            toast.success(`Leave request ${decision.status.toLowerCase()}.`);
            setDecision(null);
            await load();
        } catch (decisionError) {
            toast.error('Unable to update the leave request.');
        } finally {
            setSubmitting(false);
        }
    };

    const activeFilters = Object.values(filters).filter(Boolean).length;
    const pendingCount = summary?.pending || 0;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow="Absence management"
                title="Leave management"
                description="Track leave balances, review requests and keep the approval workflow moving."
                actions={(
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />Refresh</button>
                        <button type="button" className={cx('btnPrimary')} onClick={openRequestModal}><i className="fas fa-plus" aria-hidden="true" />New request</button>
                    </>
                )}
            />

            <div className={cx('metricGrid')}>
                <MetricCard label="Pending approval" value={summary?.pending ?? '-'} detail="Needs manager review" icon="fas fa-hourglass-half" tone="warning" />
                <MetricCard label="Approved" value={summary?.approved ?? '-'} detail="Confirmed leave" icon="fas fa-circle-check" tone="success" />
                <MetricCard label="Rejected" value={summary?.rejected ?? '-'} detail="Declined requests" icon="fas fa-circle-xmark" tone="danger" />
                <MetricCard label="On leave today" value={summary?.onLeaveToday ?? '-'} detail="Currently away" icon="fas fa-plane-departure" tone="info" />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>Leave workspace</h2>
                        <p>{pendingCount > 0 ? `${pendingCount} request${pendingCount > 1 ? 's' : ''} waiting for a decision.` : 'No requests are waiting for approval.'}</p>
                    </div>
                    <Tabs items={leaveTabs} activeTab={tab} onChange={(next) => { setTab(next); setPage(1); }} label="Leave sections" />
                </div>

                {tab === 'balance' ? (
                    <BalanceList balances={balances} loading={loading} />
                ) : (
                    <>
                        <div className={cx('toolbar')}>
                            <SearchField value={filters.search} onChange={(value) => setFilter('search', value)} placeholder="Search requests..." />
                            {tab === 'requests' && (
                                <label className={cx('selectField')}>
                                    <span>Status</span>
                                    <select value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                                        <option value="">All statuses</option>
                                        {['Pending', 'Approved', 'Rejected', 'Cancelled'].map((item) => <option key={item} value={item}>{item}</option>)}
                                    </select>
                                </label>
                            )}
                            <label className={cx('selectField')}>
                                <span>Leave type</span>
                                <select value={filters.type} onChange={(event) => setFilter('type', event.target.value)}>
                                    <option value="">All types</option>
                                    {leaveTypes.map((item) => <option key={item} value={item}>{item}</option>)}
                                </select>
                            </label>
                            {activeFilters > 0 && (
                                <div className={cx('toolbarActions')}>
                                    <button type="button" className={cx('btnGhost')} onClick={() => { setFilters({ search: '', status: '', type: '' }); setPage(1); }}>
                                        <i className="fas fa-xmark" aria-hidden="true" />Clear filters
                                    </button>
                                </div>
                            )}
                        </div>

                        {loading ? (
                            <LoadingState rows={5} />
                        ) : error ? (
                            <ErrorState title="Unable to load leave requests" description={error} onRetry={load} />
                        ) : requests.length === 0 ? (
                            <EmptyState
                                title={tab === 'approvals' ? 'No pending approvals' : 'No leave requests found'}
                                description={tab === 'approvals' ? 'All requests have been reviewed.' : 'Adjust your filters or create a new request.'}
                                icon="fas fa-plane-circle-exclamation"
                                action={<button type="button" className={cx('btnPrimary')} onClick={openRequestModal}>Create request</button>}
                            />
                        ) : (
                            <>
                                <LeaveTable requests={requests} showActions={tab === 'approvals'} onOpen={openDetail} onApprove={(item) => setDecision({ request: item, status: 'Approved' })} onReject={(item) => setDecision({ request: item, status: 'Rejected' })} />
                                <PaginationBar page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} from={pagination.from} to={pagination.to} pageSize={pagination.pageSize} onPageChange={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1); }} />
                            </>
                        )}
                    </>
                )}
            </section>

            <LeaveDetailModal detail={detail} loading={detailLoading} onClose={() => setDetail(null)} />

            <Modal
                open={modalOpen}
                title="Create leave request"
                description="Requests are routed to the employee's manager for approval."
                onClose={() => setModalOpen(false)}
                footer={(
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)} disabled={submitting}>Cancel</button>
                        <button type="submit" form="leave-form" className={cx('btnPrimary')} disabled={submitting}>
                            {submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}Submit request
                        </button>
                    </>
                )}
            >
                <form id="leave-form" className={cx('formGrid')} onSubmit={submitRequest} noValidate>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>Employee *</span>
                        <select name="employeeId" value={form.employeeId} onChange={updateForm}>
                            <option value="">Select an employee</option>
                            {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} ({employee.id})</option>)}
                        </select>
                        {formErrors.employeeId && <small className={cx('formError')}>{formErrors.employeeId}</small>}
                    </div>
                    <div className={cx('formField')}>
                        <span>Leave type</span>
                        <select name="type" value={form.type} onChange={updateForm}>
                            {leaveTypes.map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                    </div>
                    <div className={cx('formField')}>
                        <span>Days *</span>
                        <input type="number" min="1" max="30" name="days" value={form.days} onChange={updateForm} />
                        {formErrors.days && <small className={cx('formError')}>{formErrors.days}</small>}
                    </div>
                    <div className={cx('formField')}>
                        <span>Start date *</span>
                        <input type="date" name="start" value={form.start} onChange={updateForm} />
                        {formErrors.start && <small className={cx('formError')}>{formErrors.start}</small>}
                    </div>
                    <div className={cx('formField')}>
                        <span>End date *</span>
                        <input type="date" name="end" value={form.end} onChange={updateForm} />
                        {formErrors.end && <small className={cx('formError')}>{formErrors.end}</small>}
                    </div>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>Reason</span>
                        <textarea name="reason" rows={3} value={form.reason} onChange={updateForm} placeholder="Briefly explain the reason for this request" />
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(decision)}
                tone={decision?.status === 'Approved' ? 'primary' : 'danger'}
                title={decision?.status === 'Approved' ? 'Approve leave request' : 'Reject leave request'}
                message={decision ? `${decision.request.employeeName} requested ${decision.request.days} day(s) of ${decision.request.type} from ${decision.request.start} to ${decision.request.end}.` : ''}
                confirmLabel={decision?.status === 'Approved' ? 'Approve request' : 'Reject request'}
                loading={submitting}
                onConfirm={applyDecision}
                onClose={() => setDecision(null)}
            />
        </div>
    );
}

function LeaveTable({ requests, showActions, onOpen, onApprove, onReject }) {
    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <thead>
                        <tr>
                            <th>Employee</th>
                            <th>Type</th>
                            <th>Period</th>
                            <th>Days</th>
                            <th>Approver</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {requests.map((item) => (
                            <tr key={item.id}>
                                <td><strong>{item.employeeName}</strong><span className={cx('formHint', 'blockHint')}>{item.id} &middot; {item.reason || 'No reason given'}</span></td>
                                <td>{item.type}</td>
                                <td>{item.start} &rarr; {item.end}</td>
                                <td>{item.days}</td>
                                <td>{item.approver}</td>
                                <td><StatusBadge status={item.status} /></td>
                                <td>
                                    <div className={cx('tableActions')}>
                                        <button type="button" className={cx('tableAction')} title="View request" aria-label={`View leave request for ${item.employeeName}`} onClick={() => onOpen(item.id)}>
                                            <i className="fas fa-eye" aria-hidden="true" />
                                        </button>
                                        {showActions && (
                                            <>
                                                <button type="button" className={cx('tableAction')} title="Approve" aria-label={`Approve leave for ${item.employeeName}`} onClick={() => onApprove(item)}>
                                                    <i className="fas fa-check" aria-hidden="true" />
                                                </button>
                                                <button type="button" className={cx('tableAction', 'dangerAction')} title="Reject" aria-label={`Reject leave for ${item.employeeName}`} onClick={() => onReject(item)}>
                                                    <i className="fas fa-xmark" aria-hidden="true" />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </td>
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
                                <span>{item.id} · {item.type}</span>
                            </div>
                            <StatusBadge status={item.status} />
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div><dt>Period</dt><dd>{item.start} → {item.end}</dd></div>
                            <div><dt>Days</dt><dd>{item.days}</dd></div>
                            <div><dt>Approver</dt><dd>{item.approver}</dd></div>
                            <div><dt>Reason</dt><dd>{item.reason || '—'}</dd></div>
                        </dl>
                        <div className={cx('entityCardActions')}>
                            <button type="button" className={cx('btnSecondary')} onClick={() => onOpen(item.id)}><i className="fas fa-eye" aria-hidden="true" />View</button>
                            {showActions && (
                                <>
                                    <button type="button" className={cx('btnPrimary')} onClick={() => onApprove(item)}><i className="fas fa-check" aria-hidden="true" />Approve</button>
                                    <button type="button" className={cx('btnDanger')} onClick={() => onReject(item)}><i className="fas fa-xmark" aria-hidden="true" />Reject</button>
                                </>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </>
    );
}

/** Leave request detail with the approval workflow timeline. */
function LeaveDetailModal({ detail, loading, onClose }) {
    if (!loading && !detail) return null;
    return (
        <Modal
            open={loading || Boolean(detail)}
            size="lg"
            title={detail ? `Leave request ${detail.id}` : 'Leave request'}
            description={detail ? `${detail.employeeName} · ${detail.type}` : 'Loading request details'}
            onClose={onClose}
        >
            {loading || !detail ? <LoadingState rows={5} /> : (
                <>
                    <div className={cx('infoGrid')}>
                        {[
                            ['Employee', detail.employeeName],
                            ['Leave type', detail.type],
                            ['Period', `${detail.start} → ${detail.end}`],
                            ['Days', detail.days],
                            ['Approver', detail.approver],
                            ['Submitted', detail.submitted],
                        ].map(([label, value]) => (
                            <div className={cx('infoItem')} key={label}><dt>{label}</dt><dd>{value}</dd></div>
                        ))}
                    </div>
                    <h3 className={cx('infoSectionTitle')}>Reason</h3>
                    <p className={cx('reviewNarrative')}>{detail.reason || 'No reason was provided for this request.'}</p>
                    <h3 className={cx('infoSectionTitle')}>Approval workflow</h3>
                    <ol className={cx('workflow')}>
                        {detail.timeline.map((step) => (
                            <li className={cx('workflowStep', `step-${step.state}`)} key={step.label}>
                                <span className={cx('workflowIcon')}><i className={timelineIcons[step.state]} aria-hidden="true" /></span>
                                <div>
                                    <strong>{step.label}</strong>
                                    <span>{step.date}</span>
                                </div>
                            </li>
                        ))}
                    </ol>
                    <div className={cx('candidateFooterActions')}>
                        <StatusBadge status={detail.status} />
                    </div>
                </>
            )}
        </Modal>
    );
}

function BalanceList({ balances, loading }) {
    if (loading) return <LoadingState rows={4} />;
    if (!balances.length) return <EmptyState title="No leave balances" description="Balances appear once employees are added." icon="fas fa-scale-balanced" />;
    return (
        <div className={cx('balanceGrid')}>
            {balances.map((item) => {
                const annualRemaining = Math.max(0, item.annual.total - item.annual.used - item.annual.pending);
                const usedPercent = item.annual.total ? Math.round((item.annual.used / item.annual.total) * 100) : 0;
                return (
                    <article className={cx('balanceCard')} key={item.id}>
                        <div className={cx('balanceHeader')}>
                            <div>
                                <strong>{item.employeeName}</strong>
                                <span>{item.department}</span>
                            </div>
                            <span className={cx('statusBadge', annualRemaining > 5 ? 'status-success' : 'status-warning')}>{annualRemaining} days left</span>
                        </div>
                        <ProgressBar value={usedPercent} tone={usedPercent > 80 ? 'warning' : 'primary'} label="Annual leave used" />
                        <dl className={cx('balanceMeta')}>
                            <div><dt>Annual used</dt><dd>{item.annual.used} / {item.annual.total}</dd></div>
                            <div><dt>Pending</dt><dd>{item.annual.pending}</dd></div>
                            <div><dt>Sick used</dt><dd>{item.sick.used} / {item.sick.total}</dd></div>
                            <div><dt>Unpaid used</dt><dd>{item.unpaid.used} days</dd></div>
                        </dl>
                    </article>
                );
            })}
        </div>
    );
}
