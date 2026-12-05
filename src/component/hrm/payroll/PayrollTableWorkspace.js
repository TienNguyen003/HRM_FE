import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hasAnyPermission } from '../../../untils/permissions';
import { hrmService, PAYROLL_PAGE_SIZE } from '../../../services/hrmService';
import { Avatar, EmptyState, ErrorState, LoadingState, Modal, PaginationBar, StatusBadge, formatVND } from '../common/ui';
import LibrarySelect from '../common/LibrarySelect.js';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

const currentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const emptyPage = () => ({ items: [], page: 1, pageSize: PAYROLL_PAGE_SIZE, total: 0, totalPages: 1, from: 0, to: 0, month: '' });

const isDeduction = (type) => /DEDUCTION|GIẢM|KHẤU|PHẠT|DEDUCT/i.test(String(type || ''));

const MONEY_COLUMNS = ['basic', 'allowances', 'overtime', 'advance', 'unpaidLeave', 'deductions', 'net'];

/** Formula name + applied/fallback badge inside the detail modal. */
function FormulaApplied({ row, t }) {
    const applied = row.formulaApplied !== false;
    return (
        <div className={cx('formulaCell')}>
            <strong>{row.formulaName || t('payrollTable.defaultFormula')}</strong>
            <StatusBadge status={applied ? 'success' : 'warning'}>
                {t(applied ? 'payrollTable.formulaApplied' : 'payrollTable.formulaFallback')}
            </StatusBadge>
        </div>
    );
}

/**
 * Full salary detail. Kept out of the table so the grid only shows money
 * columns; formula/note/payslip context lives here instead.
 */
function PayrollDetailModal({ target, onClose, t }) {
    if (!target) return null;
    const { row, employee } = target;
    const name = row.employeeName || employee?.name || '—';
    const code = employee?.employeeId || employee?.id || row.employeeId;
    const applied = row.formulaApplied !== false;

    return (
        <Modal
            open
            size="lg"
            title={t('payrollTable.detail.title', { name })}
            description={[code, row.month].filter(Boolean).join(' · ')}
            onClose={onClose}
            footer={<button type="button" className={cx('btnSecondary')} onClick={onClose}>{t('actions.close')}</button>}
        >
            <div className={cx('detailMetrics')}>
                <div className={cx('metricMini', 'mini-success')}>
                    <span>{t('payrollTable.columns.net')}</span>
                    <strong>{formatVND(row.net)}</strong>
                </div>
                <div className={cx('metricMini')}>
                    <span>{t('payrollTable.columns.overtimeHours')}</span>
                    <strong>{row.overtimeHours}</strong>
                </div>
                <div className={cx('metricMini')}>
                    <span>{t('payrollTable.columns.leaveDays')}</span>
                    <strong>{row.leaveDays}</strong>
                </div>
            </div>

            <section className={cx('detailSection')}>
                <h3 className={cx('infoSectionTitle')}>{t('payrollTable.detail.formulaSection')}</h3>
                <div className={cx('infoCard')}>
                    <FormulaApplied row={row} t={t} />
                    {applied ? (
                        row.note && <p className={cx('formHint')}>{row.note}</p>
                    ) : (
                        <p className={cx('formulaWarning')}>
                            <i className="fas fa-triangle-exclamation" aria-hidden="true" />
                            <span>{row.note || t('payrollTable.formulaFallbackNote')}</span>
                        </p>
                    )}
                </div>
            </section>

            <section className={cx('detailSection')}>
                <h3 className={cx('infoSectionTitle')}>{t('payrollTable.detail.componentsSection')}</h3>
                {row.components.length === 0 ? (
                    <p className={cx('formHint')}>{t('payrollTable.noComponents')}</p>
                ) : (
                    <div className={cx('dataTableWrap')}>
                        <table className={cx('dataTable')}>
                            <thead>
                                <tr>
                                    <th scope="col">{t('payrollTable.detail.componentName')}</th>
                                    <th scope="col">{t('payrollTable.detail.componentType')}</th>
                                    <th scope="col" className={cx('text-right')}>{t('payrollTable.detail.componentAmount')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {row.components.map((component, index) => (
                                    <tr key={`${component.name}-${index}`}>
                                        <td>{component.name}</td>
                                        <td>{component.type}</td>
                                        <td className={isDeduction(component.type) ? cx('text-right') : cx('text-right', 'text-success')}>
                                            {formatVND(component.amount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className={cx('detailSection')}>
                <h3 className={cx('infoSectionTitle')}>{t('payrollTable.detail.payslipSection')}</h3>
                <dl className={cx('infoGrid')}>
                    <div className={cx('infoItem')}><dt>{t('payrollTable.columns.payslip')}</dt><dd>{row.payslipId || '—'}</dd></div>
                    <div className={cx('infoItem')}>
                        <dt>{t('payrollTable.detail.status')}</dt>
                        <dd>{row.payslipStatus ? <StatusBadge status={row.payslipStatus}>{row.payslipStatus}</StatusBadge> : '—'}</dd>
                    </div>
                </dl>
            </section>
        </Modal>
    );
}

/**
 * Salary-table workspace backed by `/api/hrm/payroll-table`,
 * `/api/hrm/payroll-runs` and `/api/hrm/payslips`.
 *
 * All amounts come straight from the backend — this component never computes
 * net/deductions itself. The formula is only shown as explanatory copy.
 */
export default function PayrollTableWorkspace({ employees = [] }) {
    const { t } = useTranslation(['payroll', 'translation']);
    const { state } = useAuth();
    const permissions = state.account?.role?.permissions || [];
    const canView = hasAnyPermission(permissions, ['PAYROLL_VIEW', 'SALA_VIEW']);
    const canRun = hasAnyPermission(permissions, ['PAYROLL_RUN', 'PERM_ADD']);

    const [month, setMonth] = useState(currentMonth);
    const [department, setDepartment] = useState('');
    const [page, setPage] = useState(1);
    const [payslipPage, setPayslipPage] = useState(1);
    const [table, setTable] = useState(emptyPage);
    const [payslips, setPayslips] = useState(emptyPage);
    const [runs, setRuns] = useState([]);
    const [selectedRunId, setSelectedRunId] = useState('');
    const [detailTarget, setDetailTarget] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);
    const [createForm, setCreateForm] = useState({ month: currentMonth(), department: '', amount: 0 });

    const directory = useMemo(() => {
        const byDbId = new Map();
        const byCode = new Map();
        employees.forEach((employee) => {
            if (employee.employeeDbId !== undefined && employee.employeeDbId !== null) byDbId.set(Number(employee.employeeDbId), employee);
            if (employee.employeeId) byCode.set(String(employee.employeeId), employee);
            if (employee.id) byCode.set(String(employee.id), employee);
        });
        return { byDbId, byCode };
    }, [employees]);

    const departments = useMemo(
        () => [...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
        [employees],
    );

    const load = useCallback(async () => {
        if (!month) {
            setTable(emptyPage());
            setPayslips(emptyPage());
            setLoading(false);
            return;
        }
        setLoading(true);
        setError('');
        try {
            const [tableRes, payslipRes, runsRes] = await Promise.all([
                hrmService.getPayrollTable({ month, department, page, pageSize: PAYROLL_PAGE_SIZE }),
                hrmService.getPayslips({ month, page: payslipPage, pageSize: PAYROLL_PAGE_SIZE }),
                hrmService.getPayrollRuns({ page: 1, pageSize: 100 }),
            ]);
            setTable(tableRes);
            setPayslips(payslipRes);
            setRuns(Array.isArray(runsRes?.items) ? runsRes.items : []);
        } catch {
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [month, department, page, payslipPage, t]);

    useEffect(() => {
        load();
    }, [load]);

    const monthRuns = useMemo(() => runs.filter((run) => !month || run.month === month), [runs, month]);

    // Default to an already-approved run for the month, otherwise the newest one.
    useEffect(() => {
        if (monthRuns.length === 0) {
            setSelectedRunId('');
            return;
        }
        if (!monthRuns.some((run) => run.id === selectedRunId)) {
            const approved = monthRuns.find((run) => run.status === 'Approved');
            setSelectedRunId((approved || monthRuns[monthRuns.length - 1]).id);
        }
    }, [monthRuns, selectedRunId]);

    const selectedRun = monthRuns.find((run) => run.id === selectedRunId) || null;

    const runAction = async (action, successKey) => {
        if (!selectedRunId) return;
        setBusy(true);
        try {
            await action(selectedRunId);
            toast.success(t(successKey));
            await load();
        } catch (actionError) {
            toast.error(t('payrollTable.toasts.failed', { message: actionError?.message || '' }));
        } finally {
            setBusy(false);
        }
    };

    const submitRun = async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
            await hrmService.createPayrollRun({
                month: createForm.month,
                department: createForm.department,
                amount: Number(createForm.amount) || 0,
            });
            toast.success(t('payrollTable.toasts.runCreated'));
            setCreateOpen(false);
            await load();
        } catch (submitError) {
            toast.error(t('payrollTable.toasts.failed', { message: submitError?.message || '' }));
        } finally {
            setBusy(false);
        }
    };

    if (!canView) {
        return <EmptyState title={t('payrollTable.forbiddenTitle')} description={t('payrollTable.forbiddenDescription')} icon="fas fa-lock" />;
    }

    const renderRows = (rows, source, caption) => (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <caption className={cx('srOnlyTableCaption')}>{caption}</caption>
                    <thead>
                        <tr>
                            <th scope="col">{t('payrollTable.columns.employee')}</th>
                            {MONEY_COLUMNS.map((column) => (
                                <th key={column} scope="col" className={cx('text-right')}>{t(`payrollTable.columns.${column}`)}</th>
                            ))}
                            <th scope="col" className={cx('actionsHead')}>{t('payrollTable.columns.details')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => {
                            const employee = source === 'payslip'
                                ? directory.byCode.get(String(row.employeeId))
                                : (directory.byDbId.get(Number(row.employeeId)) || directory.byCode.get(String(row.employeeId)));
                            const code = employee?.employeeId || employee?.id || row.employeeId;
                            const name = row.employeeName || employee?.name || '—';
                            const key = `${source}-${row.payslipId || row.employeeId}-${row.month || ''}`;
                            return (
                                <tr key={key}>
                                    <td>
                                        <div className={cx('personCell')}>
                                            <Avatar
                                                initials={employee?.initials || (name || '?').split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)}
                                                name={name}
                                                image={employee?.image || employee?.avatar || row.image || row.avatar}
                                                size="sm"
                                                tone="primary"
                                            />
                                            <div className={cx('personName')}>
                                                <strong>{name}</strong>
                                                <span>{code}</span>
                                            </div>
                                        </div>
                                    </td>
                                    {MONEY_COLUMNS.map((column) => (
                                        <td key={column} className={cx('text-right', column === 'net' && 'text-success')}>
                                            {column === 'net' ? <strong>{formatVND(row[column])}</strong> : formatVND(row[column])}
                                        </td>
                                    ))}
                                    <td>
                                        <button
                                            type="button"
                                            className={cx('tableAction')}
                                            onClick={() => setDetailTarget({ row, employee })}
                                            aria-label={t('payrollTable.columns.details')}
                                            title={t('payrollTable.columns.details')}
                                        >
                                            <i className="fas fa-eye" aria-hidden="true" />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <div className={cx('cardList', 'mobileOnly')}>
                {rows.map((row) => {
                    const employee = source === 'payslip'
                        ? directory.byCode.get(String(row.employeeId))
                        : (directory.byDbId.get(Number(row.employeeId)) || directory.byCode.get(String(row.employeeId)));
                    const code = employee?.employeeId || employee?.id || row.employeeId;
                    const name = row.employeeName || employee?.name || '—';
                    const key = `${source}-${row.payslipId || row.employeeId}-${row.month || ''}`;
                    return (
                        <article className={cx('entityCard')} key={key}>
                            <div className={cx('entityCardTop')}>
                                <Avatar
                                    initials={employee?.initials || (name || '?').split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2)}
                                    name={name}
                                    image={employee?.image || employee?.avatar || row.image || row.avatar}
                                    size="md"
                                    tone="primary"
                                />
                                <div className={cx('entityCardText')}>
                                    <strong>{name}</strong>
                                    <span>{code} · {row.month}</span>
                                </div>
                                <strong className={cx('text-success')}>{formatVND(row.net)}</strong>
                            </div>
                            <dl className={cx('entityCardMeta')}>
                                {MONEY_COLUMNS.filter((column) => column !== 'net').map((column) => (
                                    <div key={column}><dt>{t(`payrollTable.columns.${column}`)}</dt><dd>{formatVND(row[column])}</dd></div>
                                ))}
                            </dl>
                            <div className={cx('entityCardActions')}>
                                <button type="button" className={cx('btnSecondary')} onClick={() => setDetailTarget({ row, employee })}>
                                    <i className="fas fa-eye" />{t('payrollTable.columns.details')}
                                </button>
                            </div>
                        </article>
                    );
                })}
            </div>
        </>
    );

    return (
        <>
            <div className={cx('toolbar')}>
                <label className={cx('selectField')}>
                    <span>{t('payrollTable.month')}</span>
                    <input type="month" value={month} onChange={(event) => { setMonth(event.target.value); setPage(1); setPayslipPage(1); }} />
                </label>
                <label className={cx('selectField')}>
                    <span>{t('payrollTable.department')}</span>
                    <LibrarySelect value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1); }}>
                        <option value="">{t('payrollTable.allDepartments')}</option>
                        {departments.map((name) => <option key={name} value={name}>{name}</option>)}
                    </LibrarySelect>
                </label>
                {canRun && (
                    <label className={cx('selectField')}>
                        <span>{t('payrollTable.run')}</span>
                        <LibrarySelect value={selectedRunId} onChange={(event) => setSelectedRunId(event.target.value)} disabled={monthRuns.length === 0}>
                            <option value="">{t('payrollTable.noRun')}</option>
                            {monthRuns.map((run) => <option key={run.id} value={run.id}>{run.id} · {run.status}</option>)}
                        </LibrarySelect>
                    </label>
                )}
                {canRun && (
                    <div className={cx('toolbarActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => { setCreateForm({ month: month || currentMonth(), department, amount: 0 }); setCreateOpen(true); }}>
                            <i className="fas fa-plus" />{t('payrollTable.createRun')}
                        </button>
                        <button
                            type="button"
                            className={cx('btnSecondary')}
                            disabled={!selectedRun || selectedRun.status === 'Approved' || busy}
                            onClick={() => runAction((id) => hrmService.updatePayrollRunStatus(id, 'Approved'), 'payrollTable.toasts.runApproved')}
                        >
                            <i className="fas fa-check" />{t('payrollTable.approve')}
                        </button>
                        <button type="button" className={cx('btnPrimary')} disabled={!selectedRun || busy} onClick={() => runAction((id) => hrmService.recalculatePayrollRun(id), 'payrollTable.toasts.recalculated')}>
                            {busy && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            <i className="fas fa-rotate" />{t('payrollTable.recalculate')}
                        </button>
                    </div>
                )}
            </div>

            {/* <p className={cx('formHint')}>{t('payrollTable.formula')}</p> */}

            {loading ? <LoadingState rows={6} /> : error ? <ErrorState title={t('states.errorTitle')} description={error} onRetry={load} /> : (
                <>
                    <h3 className={cx('infoSectionTitle')}>{t('payrollTable.title', { month: table.month || month })}</h3>
                    {table.items.length === 0 ? (
                        <EmptyState title={t('payrollTable.emptyTitle')} description={t('payrollTable.emptyDescription')} icon="fas fa-table" />
                    ) : (
                        <>
                            {renderRows(table.items, 'table', t('payrollTable.caption', { count: table.items.length }))}
                            <PaginationBar page={table.page} totalPages={table.totalPages} total={table.total} from={table.from} to={table.to} pageSize={table.pageSize} onPageChange={setPage} />
                        </>
                    )}

                    <h3 className={cx('infoSectionTitle')}>{t('payrollTable.payslipsTitle')}</h3>
                    {payslips.items.length === 0 ? (
                        <EmptyState title={t('payrollTable.payslipsEmptyTitle')} description={t('payrollTable.payslipsEmptyDescription')} icon="fas fa-file-invoice-dollar" />
                    ) : (
                        <>
                            {renderRows(payslips.items, 'payslip', t('payrollTable.payslipsCaption', { count: payslips.items.length }))}
                            <PaginationBar page={payslips.page} totalPages={payslips.totalPages} total={payslips.total} from={payslips.from} to={payslips.to} pageSize={payslips.pageSize} onPageChange={setPayslipPage} />
                        </>
                    )}
                </>
            )}

            <Modal open={createOpen} title={t('payrollTable.modal.title')} onClose={() => { if (!busy) setCreateOpen(false); }}>
                <form className={cx('formGrid')} onSubmit={submitRun}>
                    <label className={cx('formField')}>
                        <span>{t('payrollTable.month')}</span>
                        <input type="month" value={createForm.month} onChange={(event) => setCreateForm((current) => ({ ...current, month: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('payrollTable.department')}</span>
                        <input value={createForm.department} onChange={(event) => setCreateForm((current) => ({ ...current, department: event.target.value }))} />
                    </label>
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>{t('payrollTable.modal.amount')}</span>
                        <input type="number" min="0" step="1000" value={createForm.amount} onChange={(event) => setCreateForm((current) => ({ ...current, amount: event.target.value }))} />
                        <small className={cx('formHint')}>{t('payrollTable.modal.amountHint')}</small>
                    </label>
                    <div className={cx('formActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setCreateOpen(false)} disabled={busy}>{t('actions.cancel')}</button>
                        <button type="submit" className={cx('btnPrimary')} disabled={busy}>{t('actions.create')}</button>
                    </div>
                </form>
            </Modal>

            <PayrollDetailModal target={detailTarget} onClose={() => setDetailTarget(null)} t={t} />
        </>
    );
}
