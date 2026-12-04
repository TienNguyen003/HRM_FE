import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import {
    ConfirmDialog,
    EmptyState,
    ErrorState,
    LoadingState,
    MetricCard,
    Modal,
    PageHeader,
    PaginationBar,
    ProgressBar,
    SearchField,
    StatusBadge,
    Tabs,
} from '../common/ui';
import { allowedTransitions, notifyWorkflowError } from '../common/workflow';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

export const LEAVE_TYPES_REFRESH_EVENT = 'hrm:leave-types-changed';

const emptyRequest = { employeeId: '', type: '', start: '', end: '', days: 1, reason: '' };

const timelineIcons = { done: 'fas fa-check', current: 'fas fa-spinner', upcoming: 'fas fa-circle' };

const toDateValue = (value) => {
    if (!value) return null;
    const raw = String(value).slice(0, 10);
    const date = new Date(`${raw}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
};

const formatDateValue = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const eachDateInRange = (start, end) => {
    const dates = [];
    const cursor = new Date(start);
    cursor.setHours(0, 0, 0, 0);
    const last = new Date(end);
    last.setHours(0, 0, 0, 0);
    while (cursor <= last) {
        dates.push(formatDateValue(cursor));
        cursor.setDate(cursor.getDate() + 1);
    }
    return dates;
};

const normalizeLeaveTypes = (rawTypes) => {
    const list = Array.isArray(rawTypes) ? rawTypes : [];
    return list
        .map((item) => {
            if (typeof item === 'string') {
                const value = item.trim();
                return value ? { value, label: value } : null;
            }
            if (item && typeof item === 'object') {
                const value = String(item.value ?? item.nameDay ?? item.name ?? item.label ?? '').trim();
                const label = String(item.label ?? item.nameDay ?? item.name ?? item.value ?? '').trim();
                if (!value) return null;
                return { value, label: label || value };
            }
            return null;
        })
        .filter(Boolean)
        .filter((item, index, arr) => arr.findIndex((candidate) => candidate.value === item.value) === index);
};

const normalizeHolidays = (rawHolidays) => {
    const list = Array.isArray(rawHolidays) ? rawHolidays : Array.isArray(rawHolidays?.result) ? rawHolidays.result : [];
    return list
        .map((item) => {
            const start = toDateValue(item?.startTime ?? item?.start ?? item?.from);
            const end = toDateValue(item?.endTime ?? item?.end ?? item?.to ?? item?.startTime ?? item?.start);
            if (!start || !end) return null;
            const from = start <= end ? start : end;
            const to = start <= end ? end : start;
            return {
                id: item?.id ?? `${formatDateValue(from)}-${formatDateValue(to)}-${item?.name || ''}`,
                name: String(item?.name ?? item?.nameDay ?? '').trim(),
                start: from,
                end: to,
            };
        })
        .filter(Boolean);
};

export default function LeaveManagement() {
    const { state, redirectLogin } = useAuth();
    const { t } = useTranslation(['leaveManagement', 'translation']);
    const { pathname } = useLocation();

    // Old deep links (e.g. from the dashboards) still work: they open the
    // matching tab of the unified screen instead of the removed legacy pages.
    const initialTab = pathname.includes('/approvals') ? 'approvals' : pathname.includes('/sabbatical_leave_logs') ? 'history' : 'requests';
    const leaveTabs = [
        { id: 'requests', label: t('tabs.requests'), icon: 'fas fa-inbox' },
        { id: 'approvals', label: t('tabs.approvals'), icon: 'fas fa-user-check' },
        { id: 'history', label: t('tabs.history'), icon: 'fas fa-clock-rotate-left' },
        { id: 'balance', label: t('tabs.balances'), icon: 'fas fa-scale-balanced' },
    ];
    const statusOptions = [
        { value: 'Pending', key: 'pending' },
        { value: 'Approved', key: 'approved' },
        { value: 'Rejected', key: 'rejected' },
        { value: 'Cancelled', key: 'cancelled' },
    ];
    const [tab, setTab] = useState(initialTab);
    const [requests, setRequests] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [summary, setSummary] = useState(null);
    const [balances, setBalances] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [leaveTypes, setLeaveTypes] = useState([]);
    const [holidays, setHolidays] = useState([]);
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
            const [requestResult, summaryResult, balanceList, directory, filterOptions, holidayResult] = await Promise.all([
                hrmService.getLeaveRequests({ ...filters, status: statusFilter, page, pageSize }),
                hrmService.getLeaveSummary(),
                hrmService.getLeaveBalances(),
                hrmService.getEmployeeDirectory({ pageSize: 100 }),
                hrmService.getFilterOptions().catch(() => null),
                hrmService.getHolidays({ pageNumber: 1, name: '' }).catch(() => []),
            ]);
            setRequests(requestResult.items);
            setPagination({
                page: requestResult.page,
                totalPages: requestResult.totalPages,
                total: requestResult.total,
                from: requestResult.from,
                to: requestResult.to,
                pageSize: requestResult.pageSize,
            });
            setSummary(summaryResult);
            setBalances(balanceList);
            setEmployees(directory.allItems || directory.items);
            setLeaveTypes(normalizeLeaveTypes(filterOptions?.leaveTypes));
            setHolidays(normalizeHolidays(holidayResult));
        } catch (loadError) {
            setError(t('states.loadError'));
        } finally {
            setLoading(false);
        }
    }, [filters, page, pageSize, tab, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    useEffect(() => {
        const handleLeaveTypesRefresh = () => {
            if (!state.isAuthenticated) return;
            hrmService
                .getFilterOptions()
                .then((filterOptions) => setLeaveTypes(normalizeLeaveTypes(filterOptions?.leaveTypes)))
                .catch(() => {});
        };
        window.addEventListener(LEAVE_TYPES_REFRESH_EVENT, handleLeaveTypesRefresh);
        return () => window.removeEventListener(LEAVE_TYPES_REFRESH_EVENT, handleLeaveTypesRefresh);
    }, [state.isAuthenticated]);

    const leaveTypeOptions = leaveTypes;

    const holidayOverlaps = useMemo(() => {
        const start = toDateValue(form.start);
        const end = toDateValue(form.end);
        if (!start || !end || end < start) return [];
        return holidays
            .map((holiday) => {
                const overlapStart = start > holiday.start ? start : holiday.start;
                const overlapEnd = end < holiday.end ? end : holiday.end;
                if (overlapEnd < overlapStart) return null;
                const dates = eachDateInRange(overlapStart, overlapEnd);
                return { ...holiday, dates };
            })
            .filter(Boolean);
    }, [form.end, form.start, holidays]);

    const holidayDateSet = useMemo(() => {
        const dates = new Set();
        holidayOverlaps.forEach((holiday) => holiday.dates.forEach((date) => dates.add(date)));
        return dates;
    }, [holidayOverlaps]);

    const estimatedLeaveDays = useMemo(() => {
        const start = toDateValue(form.start);
        const end = toDateValue(form.end);
        if (!start || !end || end < start) return null;
        const totalDays = eachDateInRange(start, end);
        const chargeableDays = totalDays.filter((date) => !holidayDateSet.has(date));
        return {
            totalDays: totalDays.length,
            holidayDays: totalDays.length - chargeableDays.length,
            chargeableDays: chargeableDays.length,
        };
    }, [form.end, form.start, holidayDateSet]);

    const setFilter = (name, value) => {
        setFilters((current) => ({ ...current, [name]: value }));
        setPage(1);
    };

    const openRequestModal = () => {
        const defaultType = leaveTypeOptions[0]?.value || '';
        setForm({ ...emptyRequest, employeeId: employees[0]?.id || '', type: defaultType });
        setFormErrors({});
        setModalOpen(true);
    };

    const updateForm = (event) => {
        const { name, value } = event.target;
        setForm((current) => {
            const next = { ...current, [name]: value };
            if (name === 'start' || name === 'end') {
                const start = toDateValue(name === 'start' ? value : current.start);
                const end = toDateValue(name === 'end' ? value : current.end);
                if (start && end && end >= start) {
                    const dates = eachDateInRange(start, end);
                    const holidayDates = new Set();
                    holidays.forEach((holiday) => {
                        const overlapStart = start > holiday.start ? start : holiday.start;
                        const overlapEnd = end < holiday.end ? end : holiday.end;
                        if (overlapEnd < overlapStart) return;
                        eachDateInRange(overlapStart, overlapEnd).forEach((date) => holidayDates.add(date));
                    });
                    const chargeable = dates.filter((date) => !holidayDates.has(date)).length;
                    next.days = chargeable;
                }
            }
            return next;
        });
        setFormErrors((current) => ({ ...current, [name]: '' }));
    };

    const submitRequest = async (event) => {
        event.preventDefault();
        const errors = {};
        if (!form.employeeId) errors.employeeId = t('validation.selectEmployee');
        if (!form.type) errors.type = t('validation.typeRequired');
        if (!form.start) errors.start = t('validation.startDateRequired');
        if (!form.end) errors.end = t('validation.endDateRequired');
        if (form.start && form.end && form.end < form.start) errors.end = t('validation.endDateAfterStart');
        if (estimatedLeaveDays && estimatedLeaveDays.chargeableDays < 1) errors.days = t('validation.allHolidayRange');
        if (Number(form.days) < 1) errors.days = errors.days || t('validation.daysMinimum');
        setFormErrors(errors);
        if (Object.keys(errors).length) return;

        setSubmitting(true);
        try {
            const result = await hrmService.createLeaveRequest({
                ...form,
                days: Number(form.days),
            });
            const createdDays = Number(result?.days ?? form.days);
            toast.success(t('toasts.submittedWithDays', { days: createdDays }));
            setModalOpen(false);
            await load();
        } catch (submitError) {
            const message = submitError?.message || t('toasts.submitError');
            toast.error(message);
            if (Number(submitError?.status) === 400) {
                setFormErrors((current) => ({ ...current, submit: message }));
            }
        } finally {
            setSubmitting(false);
        }
    };

    const openDetail = async (id) => {
        setDetailLoading(true);
        try {
            setDetail(await hrmService.getLeaveById(id));
        } catch (detailError) {
            toast.error(t('toasts.detailError'));
        } finally {
            setDetailLoading(false);
        }
    };

    const applyDecision = async () => {
        if (!decision) return;
        setSubmitting(true);
        try {
            await hrmService.updateLeaveStatus(decision.request.id, decision.status, 'Current manager');
            toast.success(decision.status === 'Approved' ? t('toasts.approved') : t('toasts.rejected'));
            setDecision(null);
            await load();
        } catch (decisionError) {
            notifyWorkflowError(decisionError, 'toasts.decisionError', t);
        } finally {
            setSubmitting(false);
        }
    };

    const activeFilters = Object.values(filters).filter(Boolean).length;
    const pendingCount = summary?.pending || 0;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                actions={
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={load}>
                            <i className="fas fa-rotate" aria-hidden="true" />
                            {t('actions.refresh')}
                        </button>
                        <button type="button" className={cx('btnPrimary')} onClick={openRequestModal}>
                            <i className="fas fa-plus" aria-hidden="true" />
                            {t('actions.newRequest')}
                        </button>
                    </>
                }
            />

            <div className={cx('metricGrid')}>
                <MetricCard
                    label={t('metrics.pending.label')}
                    value={summary?.pending ?? '-'}
                    detail={t('metrics.pending.detail')}
                    icon="fas fa-hourglass-half"
                    tone="warning"
                />
                <MetricCard
                    label={t('metrics.approved.label')}
                    value={summary?.approved ?? '-'}
                    detail={t('metrics.approved.detail')}
                    icon="fas fa-circle-check"
                    tone="success"
                />
                <MetricCard
                    label={t('metrics.rejected.label')}
                    value={summary?.rejected ?? '-'}
                    detail={t('metrics.rejected.detail')}
                    icon="fas fa-circle-xmark"
                    tone="danger"
                />
                <MetricCard
                    label={t('metrics.onLeaveToday.label')}
                    value={summary?.onLeaveToday ?? '-'}
                    detail={t('metrics.onLeaveToday.detail')}
                    icon="fas fa-plane-departure"
                    tone="info"
                />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('workspace.title')}</h2>
                        <p>{pendingCount > 0 ? t('workspace.pendingCount', { count: pendingCount }) : t('workspace.noneWaiting')}</p>
                    </div>
                    <Tabs
                        items={leaveTabs}
                        activeTab={tab}
                        onChange={(next) => {
                            setTab(next);
                            setPage(1);
                        }}
                        label={t('workspace.tabsLabel')}
                    />
                </div>

                {tab === 'balance' ? (
                    <BalanceList balances={balances} loading={loading} />
                ) : (
                    <>
                        <div className={cx('toolbar')}>
                            <div style={{ alignSelf: 'end' }}>
                                <SearchField
                                    value={filters.search}
                                    onChange={(event) => setFilter('search', event.target.value)}
                                    placeholder={t('filters.searchPlaceholder')}
                                />
                            </div>
                            {tab === 'requests' && (
                                <label className={cx('selectField')}>
                                    <span>{t('filters.status')}</span>
                                    <LibrarySelect value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                                        <option value="">{t('filters.allStatuses')}</option>
                                        {statusOptions.map((item) => (
                                            <option key={item.value} value={item.value}>
                                                {t(`statusOptions.${item.key}`)}
                                            </option>
                                        ))}
                                    </LibrarySelect>
                                </label>
                            )}
                            <label className={cx('selectField')}>
                                <span>{t('filters.leaveType')}</span>
                                <LibrarySelect value={filters.type} onChange={(event) => setFilter('type', event.target.value)}>
                                    <option value="">{t('filters.allTypes')}</option>
                                    {leaveTypeOptions.map((item) => (
                                        <option key={item.value} value={item.value}>
                                            {item.label}
                                        </option>
                                    ))}
                                </LibrarySelect>
                            </label>
                            {activeFilters > 0 && (
                                <div className={cx('toolbarActions')}>
                                    <button
                                        type="button"
                                        className={cx('btnGhost')}
                                        onClick={() => {
                                            setFilters({ search: '', status: '', type: '' });
                                            setPage(1);
                                        }}
                                    >
                                        <i className="fas fa-xmark" aria-hidden="true" />
                                        {t('actions.clearFilters')}
                                    </button>
                                </div>
                            )}
                        </div>

                        {loading ? (
                            <LoadingState rows={5} />
                        ) : error ? (
                            <ErrorState title={t('states.loadErrorTitle')} description={error} onRetry={load} />
                        ) : requests.length === 0 ? (
                            <EmptyState
                                title={tab === 'approvals' ? t('states.noApprovalsTitle') : t('states.emptyTitle')}
                                description={tab === 'approvals' ? t('states.noApprovalsDescription') : t('states.emptyDescription')}
                                icon="fas fa-plane-circle-exclamation"
                                action={
                                    <button type="button" className={cx('btnPrimary')} onClick={openRequestModal}>
                                        {t('actions.createRequest')}
                                    </button>
                                }
                            />
                        ) : (
                            <>
                                <LeaveTable
                                    requests={requests}
                                    showActions={tab === 'approvals'}
                                    canApprove={(item) => allowedTransitions('leave', item.status).includes('Approved')}
                                    canReject={(item) => allowedTransitions('leave', item.status).includes('Rejected')}
                                    onOpen={openDetail}
                                    onApprove={(item) => setDecision({ request: item, status: 'Approved' })}
                                    onReject={(item) => setDecision({ request: item, status: 'Rejected' })}
                                />
                                <PaginationBar
                                    page={pagination.page}
                                    totalPages={pagination.totalPages}
                                    total={pagination.total}
                                    from={pagination.from}
                                    to={pagination.to}
                                    pageSize={pagination.pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={(value) => {
                                        setPageSize(value);
                                        setPage(1);
                                    }}
                                />
                            </>
                        )}
                    </>
                )}
            </section>

            <LeaveDetailModal detail={detail} loading={detailLoading} onClose={() => setDetail(null)} />

            <Modal
                open={modalOpen}
                title={t('modal.title')}
                description={t('modal.description')}
                onClose={() => setModalOpen(false)}
                footer={
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)} disabled={submitting}>
                            {t('actions.cancel')}
                        </button>
                        <button type="submit" form="leave-form" className={cx('btnPrimary')} disabled={submitting}>
                            {submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            {t('actions.submitRequest')}
                        </button>
                    </>
                }
            >
                <form id="leave-form" className={cx('formGrid')} onSubmit={submitRequest} noValidate>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>{t('modal.employee')}</span>
                        <LibrarySelect name="employeeId" value={form.employeeId} onChange={updateForm}>
                            <option value="">{t('modal.selectEmployee')}</option>
                            {employees.map((employee) => (
                                <option key={employee.id} value={employee.id}>
                                    {employee.name} ({employee.id})
                                </option>
                            ))}
                        </LibrarySelect>
                        {formErrors.employeeId && <small className={cx('formError')}>{formErrors.employeeId}</small>}
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('modal.leaveType')}</span>
                        <LibrarySelect name="type" value={form.type} onChange={updateForm}>
                            <option value="">{t('modal.selectLeaveType')}</option>
                            {leaveTypeOptions.map((item) => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </LibrarySelect>
                        {formErrors.type && <small className={cx('formError')}>{formErrors.type}</small>}
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('modal.days')}</span>
                        <input type="number" min="1" max="30" name="days" value={form.days} onChange={updateForm} />
                        {formErrors.days && <small className={cx('formError')}>{formErrors.days}</small>}
                        {/* <small className={cx('formHint')}>
                            {estimatedLeaveDays &&
                                t('modal.estimatedDaysHint', {
                                    days: estimatedLeaveDays.chargeableDays,
                                    holidays: estimatedLeaveDays.holidayDays,
                                })}
                        </small> */}
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('modal.startDate')}</span>
                        <input type="date" name="start" value={form.start} onChange={updateForm} />
                        {formErrors.start && <small className={cx('formError')}>{formErrors.start}</small>}
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('modal.endDate')}</span>
                        <input type="date" name="end" value={form.end} onChange={updateForm} />
                        {formErrors.end && <small className={cx('formError')}>{formErrors.end}</small>}
                    </div>
                    {holidayOverlaps.length > 0 && (
                        <div className={cx('formField', 'formFieldFull')}>
                            <div className={cx('formAlert', 'formAlertWarning')} role="status">
                                <strong>{t('modal.holidayWarningTitle')}</strong>
                                <p>{t('modal.holidayWarningBody')}</p>
                                <ul>
                                    {holidayOverlaps.map((holiday) => (
                                        <li key={holiday.id}>
                                            {holiday.name ? `${holiday.name}: ` : ''}
                                            {holiday.dates.join(', ')}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )}
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>{t('modal.reason')}</span>
                        <textarea name="reason" rows={3} value={form.reason} onChange={updateForm} placeholder={t('modal.reasonPlaceholder')} />
                    </div>
                    {formErrors.submit && (
                        <div className={cx('formField', 'formFieldFull')}>
                            <small className={cx('formError')}>{formErrors.submit}</small>
                        </div>
                    )}
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(decision)}
                tone={decision?.status === 'Approved' ? 'primary' : 'danger'}
                title={decision?.status === 'Approved' ? t('confirm.approveTitle') : t('confirm.rejectTitle')}
                message={
                    decision
                        ? t('confirm.message', {
                              name: decision.request.employeeName,
                              days: decision.request.days,
                              type: decision.request.type,
                              start: decision.request.start,
                              end: decision.request.end,
                          })
                        : ''
                }
                confirmLabel={decision?.status === 'Approved' ? t('confirm.approveLabel') : t('confirm.rejectLabel')}
                loading={submitting}
                onConfirm={applyDecision}
                onClose={() => setDecision(null)}
            />
        </div>
    );
}

function LeaveTable({ requests, showActions, canApprove, canReject, onOpen, onApprove, onReject }) {
    const { t } = useTranslation(['leaveManagement', 'translation']);
    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <thead>
                        <tr>
                            <th>{t('columns.employee')}</th>
                            <th>{t('columns.type')}</th>
                            <th>{t('columns.period')}</th>
                            <th>{t('columns.days')}</th>
                            <th>{t('columns.approver')}</th>
                            <th>{t('columns.status')}</th>
                            <th>{t('columns.actions')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {requests.map((item) => (
                            <tr key={item.id}>
                                <td>
                                    <strong>{item.employeeName}</strong>
                                    <span className={cx('formHint', 'blockHint')}>
                                        {item.id} &middot; {item.reason || t('table.noReason')}
                                    </span>
                                </td>
                                <td>{item.type}</td>
                                <td>
                                    {item.start} &rarr; {item.end}
                                </td>
                                <td>{item.days}</td>
                                <td>{item.approver}</td>
                                <td>
                                    <StatusBadge status={item.status}>{t(`statusOptions.${item.status.toLowerCase()}`)}</StatusBadge>
                                </td>
                                <td>
                                    <div className={cx('tableActions')}>
                                        <button
                                            type="button"
                                            className={cx('tableAction')}
                                            title={t('table.viewRequestTitle')}
                                            aria-label={t('aria.viewRequest', { name: item.employeeName })}
                                            onClick={() => onOpen(item.id)}
                                        >
                                            <i className="fas fa-eye" aria-hidden="true" />
                                        </button>
                                        {showActions && (
                                            <>
                                                <button
                                                    type="button"
                                                    className={cx('tableAction')}
                                                    title={t('table.approveTitle')}
                                                    aria-label={t('aria.approve', { name: item.employeeName })}
                                                    disabled={!canApprove(item)}
                                                    onClick={() => onApprove(item)}
                                                >
                                                    <i className="fas fa-check" aria-hidden="true" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className={cx('tableAction', 'dangerAction')}
                                                    title={t('table.rejectTitle')}
                                                    aria-label={t('aria.reject', { name: item.employeeName })}
                                                    disabled={!canReject(item)}
                                                    onClick={() => onReject(item)}
                                                >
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
                                <span>
                                    {item.id} · {item.type}
                                </span>
                            </div>
                            <StatusBadge status={item.status}>{t(`statusOptions.${item.status.toLowerCase()}`)}</StatusBadge>
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div>
                                <dt>{t('columns.period')}</dt>
                                <dd>
                                    {item.start} → {item.end}
                                </dd>
                            </div>
                            <div>
                                <dt>{t('columns.days')}</dt>
                                <dd>{item.days}</dd>
                            </div>
                            <div>
                                <dt>{t('columns.approver')}</dt>
                                <dd>{item.approver}</dd>
                            </div>
                            <div>
                                <dt>{t('detail.reasonTitle')}</dt>
                                <dd>{item.reason || '—'}</dd>
                            </div>
                        </dl>
                        <div className={cx('entityCardActions')}>
                            <button type="button" className={cx('btnSecondary')} onClick={() => onOpen(item.id)}>
                                <i className="fas fa-eye" aria-hidden="true" />
                                {t('actions.view')}
                            </button>
                            {showActions && (
                                <>
                                    <button type="button" className={cx('btnPrimary')} disabled={!canApprove(item)} onClick={() => onApprove(item)}>
                                        <i className="fas fa-check" aria-hidden="true" />
                                        {t('actions.approve')}
                                    </button>
                                    <button type="button" className={cx('btnDanger')} disabled={!canReject(item)} onClick={() => onReject(item)}>
                                        <i className="fas fa-xmark" aria-hidden="true" />
                                        {t('actions.reject')}
                                    </button>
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
    const { t } = useTranslation(['leaveManagement', 'translation']);
    if (!loading && !detail) return null;
    return (
        <Modal
            open={loading || Boolean(detail)}
            size="lg"
            title={detail ? t('detail.titleWithId', { id: detail.id }) : t('detail.title')}
            description={detail ? t('detail.subtitle', { name: detail.employeeName, type: detail.type }) : t('detail.loading')}
            onClose={onClose}
        >
            {loading || !detail ? (
                <LoadingState rows={5} />
            ) : (
                <>
                    <div className={cx('infoGrid')}>
                        {[
                            [t('detail.employee'), detail.employeeName],
                            [t('detail.leaveType'), detail.type],
                            [t('detail.period'), `${detail.start} → ${detail.end}`],
                            [t('detail.days'), detail.days],
                            [t('detail.approver'), detail.approver],
                            [t('detail.submitted'), detail.submitted],
                        ].map(([label, value]) => (
                            <div className={cx('infoItem')} key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </div>
                    <h3 className={cx('infoSectionTitle')}>{t('detail.reasonTitle')}</h3>
                    <p className={cx('reviewNarrative')}>{detail.reason || t('detail.noReason')}</p>
                    <h3 className={cx('infoSectionTitle')}>{t('detail.workflowTitle')}</h3>
                    <ol className={cx('workflow')}>
                        {detail.timeline.map((step) => (
                            <li className={cx('workflowStep', `step-${step.state}`)} key={step.label}>
                                <span className={cx('workflowIcon')}>
                                    <i className={timelineIcons[step.state]} aria-hidden="true" />
                                </span>
                                <div>
                                    <strong>{step.label}</strong>
                                    <span>{step.date}</span>
                                </div>
                            </li>
                        ))}
                    </ol>
                    <div className={cx('candidateFooterActions')}>
                        <StatusBadge status={detail.status}>{t(`statusOptions.${detail.status.toLowerCase()}`)}</StatusBadge>
                    </div>
                </>
            )}
        </Modal>
    );
}

function BalanceList({ balances, loading }) {
    const { t } = useTranslation(['leaveManagement', 'translation']);
    if (loading) return <LoadingState rows={4} />;
    if (!balances.length) return <EmptyState title={t('balance.emptyTitle')} description={t('balance.emptyDescription')} icon="fas fa-scale-balanced" />;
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
                            <span className={cx('statusBadge', annualRemaining > 5 ? 'status-success' : 'status-warning')}>
                                {t('balance.daysLeft', { count: annualRemaining })}
                            </span>
                        </div>
                        <ProgressBar value={usedPercent} tone={usedPercent > 80 ? 'warning' : 'primary'} label={t('balance.annualUsedLabel')} />
                        <dl className={cx('balanceMeta')}>
                            <div>
                                <dt>{t('balance.annualUsed')}</dt>
                                <dd>
                                    {item.annual.used} / {item.annual.total}
                                </dd>
                            </div>
                            <div>
                                <dt>{t('balance.pending')}</dt>
                                <dd>{item.annual.pending}</dd>
                            </div>
                            <div>
                                <dt>{t('balance.sickUsed')}</dt>
                                <dd>
                                    {item.sick.used} / {item.sick.total}
                                </dd>
                            </div>
                            <div>
                                <dt>{t('balance.unpaidUsed')}</dt>
                                <dd>{t('balance.days', { count: item.unpaid.used })}</dd>
                            </div>
                        </dl>
                    </article>
                );
            })}
        </div>
    );
}
