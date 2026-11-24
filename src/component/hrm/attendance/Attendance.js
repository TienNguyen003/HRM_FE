import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, PaginationBar, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

export default function Attendance() {
    const { t } = useTranslation(['attendance', 'translation']);
    const { state, redirectLogin } = useAuth();
    const [view, setView] = useState('table');
    const [filters, setFilters] = useState({ date: '', department: '', status: '', employeeId: '' });
    const [records, setRecords] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [summary, setSummary] = useState(null);
    const [calendar, setCalendar] = useState(null);
    const [month, setMonth] = useState('2026-09');
    const [employees, setEmployees] = useState([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const viewTabs = [
        { id: 'table', label: t('tabs.table'), icon: 'fas fa-table-list' },
        { id: 'calendar', label: t('tabs.calendar'), icon: 'fas fa-calendar-days' },
    ];

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [recordResult, summaryResult, directory] = await Promise.all([
                hrmService.getAttendanceRecords({ ...filters, page, pageSize }),
                hrmService.getAttendanceSummary(),
                hrmService.getEmployeeDirectory({ pageSize: 100 }),
            ]);
            setRecords(recordResult.items);
            setPagination({ page: recordResult.page, totalPages: recordResult.totalPages, total: recordResult.total, from: recordResult.from, to: recordResult.to, pageSize: recordResult.pageSize });
            setSummary(summaryResult);
            setEmployees(directory.allItems || directory.items);
        } catch (loadError) {
            setError(t('states.loadError'));
        } finally {
            setLoading(false);
        }
    }, [filters, page, pageSize, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    useEffect(() => {
        let active = true;
        hrmService.getAttendanceCalendar(month, filters.department).then((result) => {
            if (active) setCalendar(result);
        });
        return () => { active = false; };
    }, [filters.department, month]);

    const shiftMonth = (delta) => {
        const [year, monthIndex] = month.split('-').map(Number);
        const next = new Date(year, monthIndex - 1 + delta, 1);
        setMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
    };

    const setFilter = (name, value) => {
        setFilters((current) => ({ ...current, [name]: value }));
        setPage(1);
    };

    const resetFilters = () => {
        setFilters({ date: '', department: '', status: '', employeeId: '' });
        setPage(1);
    };

    const activeFilters = Object.values(filters).filter(Boolean).length;
    const selectedEmployee = employees.find((employee) => employee.id === filters.employeeId);

    const handlePunch = async (employeeId, action) => {
        try {
            if (action === 'in') {
                await hrmService.checkIn(employeeId);
                toast.success(t('toasts.checkedIn'));
            } else {
                await hrmService.checkOut(employeeId);
                toast.success(t('toasts.checkedOut'));
            }
            await load();
        } catch (punchError) {
            toast.error(t('toasts.punchError'));
        }
    };

    const statusOptions = [
        { value: 'Present', key: 'present' },
        { value: 'Late', key: 'late' },
        { value: 'Absent', key: 'absent' },
        { value: 'On Leave', key: 'onLeave' },
        { value: 'Working From Home', key: 'workingFromHome' },
    ];

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />{t('actions.refresh')}</button>}
            />

            <div className={cx('metricGrid')}>
                <MetricCard label={t('metrics.presentToday.label')} value={summary?.present ?? '-'} detail={t('metrics.presentToday.detail')} icon="fas fa-user-check" tone="success" />
                <MetricCard label={t('metrics.late.label')} value={summary?.late ?? '-'} detail={t('metrics.late.detail')} icon="fas fa-clock" tone="warning" />
                <MetricCard label={t('metrics.absent.label')} value={summary?.absent ?? '-'} detail={t('metrics.absent.detail')} icon="fas fa-user-xmark" tone="danger" />
                <MetricCard label={t('metrics.onLeave.label')} value={summary?.onLeave ?? '-'} detail={t('metrics.onLeave.detail')} icon="fas fa-plane-departure" tone="info" />
            </div>

            {selectedEmployee && (
                <section className={cx('section', 'punchPanel')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('punch.title')}</h2>
                            <p>{t('punch.forEmployee', { name: selectedEmployee.name, id: selectedEmployee.id })}</p>
                        </div>
                    </div>
                    <div className={cx('punchActions')}>
                        <button type="button" className={cx('btnPrimary')} onClick={() => handlePunch(selectedEmployee.id, 'in')}>
                            <i className="fas fa-arrow-right-to-bracket" aria-hidden="true" />{t('actions.checkIn')}
                        </button>
                        <button type="button" className={cx('btnSecondary')} onClick={() => handlePunch(selectedEmployee.id, 'out')}>
                            <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" />{t('actions.checkOut')}
                        </button>
                        <button type="button" className={cx('btnGhost')} onClick={() => setFilter('employeeId', '')}>{t('actions.clearSelection')}</button>
                    </div>
                </section>
            )}

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('records.title')}</h2>
                        <p>{t('records.subtitle')}</p>
                    </div>
                    <Tabs items={viewTabs} activeTab={view} onChange={setView} label={t('records.viewLabel')} />
                </div>

                <div className={cx('toolbar')}>
                    <label className={cx('selectField')}>
                        <span>{t('filters.date')}</span>
                        <input type="date" value={filters.date} onChange={(event) => setFilter('date', event.target.value)} />
                    </label>
                    <label className={cx('selectField')}>
                        <span>{t('filters.department')}</span>
                        <LibrarySelect value={filters.department} onChange={(event) => setFilter('department', event.target.value)}>
                            <option value="">{t('filters.allDepartments')}</option>
                            {(summary?.departmentBreakdown || []).map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                        </LibrarySelect>
                    </label>
                    <label className={cx('selectField')}>
                        <span>{t('filters.employee')}</span>
                        <LibrarySelect value={filters.employeeId} onChange={(event) => setFilter('employeeId', event.target.value)}>
                            <option value="">{t('filters.allEmployees')}</option>
                            {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                        </LibrarySelect>
                    </label>
                    <label className={cx('selectField')}>
                        <span>{t('filters.status')}</span>
                        <LibrarySelect value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                            <option value="">{t('filters.allStatuses')}</option>
                            {statusOptions.map((item) => <option key={item.value} value={item.value}>{t(`statusOptions.${item.key}`)}</option>)}
                        </LibrarySelect>
                    </label>
                    {activeFilters > 0 && (
                        <div className={cx('toolbarActions')}>
                            <button type="button" className={cx('btnGhost')} onClick={resetFilters}><i className="fas fa-xmark" aria-hidden="true" />{t('actions.clearFilters')}</button>
                        </div>
                    )}
                </div>

                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title={t('states.loadErrorTitle')} description={error} onRetry={load} />
                ) : view === 'table' ? (
                    records.length === 0 ? (
                        <EmptyState title={t('states.emptyTitle')} description={t('states.emptyDescription')} icon="fas fa-calendar-xmark" action={activeFilters > 0 ? <button type="button" className={cx('btnSecondary')} onClick={resetFilters}>{t('actions.clearFilters')}</button> : null} />
                    ) : (
                        <>
                            <AttendanceTable records={records} />
                            <PaginationBar page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} from={pagination.from} to={pagination.to} pageSize={pagination.pageSize} onPageChange={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1); }} />
                        </>
                    )
                ) : (
                    <AttendanceCalendar calendar={calendar} month={month} onShift={shiftMonth} />
                )}
            </section>

            {summary?.lateEmployees?.length > 0 && (
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('late.title')}</h2>
                            <p>{t('late.subtitle')}</p>
                        </div>
                    </div>
                    <div className={cx('lateList')}>
                        {summary.lateEmployees.map((record) => (
                            <div className={cx('lateItem')} key={record.id}>
                                <span className={cx('lateAvatar')}>{record.employeeName.split(' ').slice(-1)[0]?.[0] || 'N'}</span>
                                <div>
                                    <strong>{record.employeeName}</strong>
                                    <span>{record.department} &middot; {record.dateLabel}</span>
                                </div>
                                <span className={cx('lateTime')}>{t('late.minutes', { count: record.lateMinutes })}</span>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

function AttendanceTable({ records }) {
    const { t } = useTranslation(['attendance', 'translation']);
    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <thead>
                        <tr>
                            <th>{t('columns.date')}</th>
                            <th>{t('columns.employee')}</th>
                            <th>{t('columns.department')}</th>
                            <th>{t('columns.checkIn')}</th>
                            <th>{t('columns.checkOut')}</th>
                            <th>{t('columns.hours')}</th>
                            <th>{t('columns.status')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {records.map((record) => (
                            <tr key={record.id}>
                                <td>{record.dateLabel}<span className={cx('formHint', 'blockHint')}>{record.weekday}</span></td>
                                <td><strong>{record.employeeName}</strong><span className={cx('formHint', 'blockHint')}>{record.employeeId}</span></td>
                                <td>{record.department}</td>
                                <td>{record.checkIn}{record.lateMinutes > 0 && <span className={cx('formHint', 'blockHint')}>{t('late.minutes', { count: record.lateMinutes })}</span>}</td>
                                <td>{record.checkOut}</td>
                                <td>{record.hours}</td>
                                <td><StatusBadge status={record.status} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className={cx('cardList', 'mobileOnly')}>
                {records.map((record) => (
                    <article className={cx('entityCard')} key={record.id}>
                        <div className={cx('entityCardTop')}>
                            <span className={cx('lateAvatar')}>{record.employeeName.split(' ').slice(-1)[0]?.[0] || 'N'}</span>
                            <div className={cx('entityCardText')}>
                                <strong>{record.employeeName}</strong>
                                <span>{record.dateLabel} · {record.weekday}</span>
                            </div>
                            <StatusBadge status={record.status} />
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div><dt>{t('columns.department')}</dt><dd>{record.department}</dd></div>
                            <div><dt>{t('columns.checkIn')}</dt><dd>{record.checkIn}</dd></div>
                            <div><dt>{t('columns.checkOut')}</dt><dd>{record.checkOut}</dd></div>
                            <div><dt>{t('columns.hours')}</dt><dd>{record.hours}</dd></div>
                        </dl>
                    </article>
                ))}
            </div>
        </>
    );
}

function AttendanceCalendar({ calendar, month, onShift }) {
    const { t } = useTranslation(['attendance', 'translation']);
    if (!calendar) return <LoadingState rows={4} />;
    const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    return (
        <div className={cx('calendarWrap')}>
            <div className={cx('calendarNav')}>
                <button type="button" className={cx('tableAction')} onClick={() => onShift(-1)} aria-label={t('calendar.previousMonth')}><i className="fas fa-chevron-left" aria-hidden="true" /></button>
                <strong>{monthLabel}</strong>
                <button type="button" className={cx('tableAction')} onClick={() => onShift(1)} aria-label={t('calendar.nextMonth')}><i className="fas fa-chevron-right" aria-hidden="true" /></button>
            </div>
            <div className={cx('calendarScroll')} role="region" aria-label={t('calendar.regionAria', { month: monthLabel })} tabIndex={0}>
                <div className={cx('calendarGrid', 'calendarHead')}>
                    {calendar.weekdays.map((day) => <div key={day} className={cx('calendarHeadCell')}>{day}</div>)}
                </div>
                <div className={cx('calendarGrid')}>
                    {calendar.cells.map((cell) => {
                        const hasData = cell.present + cell.late + cell.absent + cell.onLeave + cell.remote > 0;
                        return (
                            <div className={cx('calendarCell', { hasData })} key={cell.date}>
                                <span className={cx('calendarDay')}>{cell.day}</span>
                                {hasData && (
                                    <div className={cx('calendarStats')}>
                                        {cell.present > 0 && <span className={cx('calendarChip', 'chip-success')}>{t('calendar.present', { count: cell.present })}</span>}
                                        {cell.late > 0 && <span className={cx('calendarChip', 'chip-warning')}>{t('calendar.late', { count: cell.late })}</span>}
                                        {cell.absent > 0 && <span className={cx('calendarChip', 'chip-danger')}>{t('calendar.absent', { count: cell.absent })}</span>}
                                        {cell.onLeave > 0 && <span className={cx('calendarChip', 'chip-info')}>{t('calendar.leave', { count: cell.onLeave })}</span>}
                                        {cell.remote > 0 && <span className={cx('calendarChip', 'chip-neutral')}>{t('calendar.remote', { count: cell.remote })}</span>}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}