import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, PaginationBar, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

const viewTabs = [
    { id: 'table', label: 'Table', icon: 'fas fa-table-list' },
    { id: 'calendar', label: 'Calendar', icon: 'fas fa-calendar-days' },
];

export default function Attendance() {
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
            setError('Unable to load attendance data. Please try again.');
        } finally {
            setLoading(false);
        }
    }, [filters, page, pageSize]);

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
                toast.success('Checked in successfully.');
            } else {
                await hrmService.checkOut(employeeId);
                toast.success('Checked out successfully.');
            }
            await load();
        } catch (punchError) {
            toast.error('Unable to record attendance. Please try again.');
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow="Time & attendance"
                title="Attendance"
                description="Monitor daily attendance, spot late arrivals and keep working hours accurate."
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />Refresh</button>}
            />

            <div className={cx('metricGrid')}>
                <MetricCard label="Present today" value={summary?.present ?? '-'} detail="Checked in on time" icon="fas fa-user-check" tone="success" />
                <MetricCard label="Late arrivals" value={summary?.late ?? '-'} detail="After the allowed window" icon="fas fa-clock" tone="warning" />
                <MetricCard label="Absent today" value={summary?.absent ?? '-'} detail="No attendance record" icon="fas fa-user-xmark" tone="danger" />
                <MetricCard label="On leave" value={summary?.onLeave ?? '-'} detail="Approved leave today" icon="fas fa-plane-departure" tone="info" />
            </div>

            {selectedEmployee && (
                <section className={cx('section', 'punchPanel')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Quick check-in / check-out</h2>
                            <p>Record attendance for {selectedEmployee.name} ({selectedEmployee.id}).</p>
                        </div>
                    </div>
                    <div className={cx('punchActions')}>
                        <button type="button" className={cx('btnPrimary')} onClick={() => handlePunch(selectedEmployee.id, 'in')}>
                            <i className="fas fa-arrow-right-to-bracket" aria-hidden="true" />Check in
                        </button>
                        <button type="button" className={cx('btnSecondary')} onClick={() => handlePunch(selectedEmployee.id, 'out')}>
                            <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" />Check out
                        </button>
                        <button type="button" className={cx('btnGhost')} onClick={() => setFilter('employeeId', '')}>Clear selection</button>
                    </div>
                </section>
            )}

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>Attendance records</h2>
                        <p>Filter by date, department, employee or status.</p>
                    </div>
                    <Tabs items={viewTabs} activeTab={view} onChange={setView} label="Attendance view" />
                </div>

                <div className={cx('toolbar')}>
                    <label className={cx('selectField')}>
                        <span>Date</span>
                        <input type="date" value={filters.date} onChange={(event) => setFilter('date', event.target.value)} />
                    </label>
                    <label className={cx('selectField')}>
                        <span>Department</span>
                        <select value={filters.department} onChange={(event) => setFilter('department', event.target.value)}>
                            <option value="">All departments</option>
                            {(summary?.departmentBreakdown || []).map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                        </select>
                    </label>
                    <label className={cx('selectField')}>
                        <span>Employee</span>
                        <select value={filters.employeeId} onChange={(event) => setFilter('employeeId', event.target.value)}>
                            <option value="">All employees</option>
                            {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                        </select>
                    </label>
                    <label className={cx('selectField')}>
                        <span>Status</span>
                        <select value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                            <option value="">All statuses</option>
                            {['Present', 'Late', 'Absent', 'On Leave', 'Working From Home'].map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                    </label>
                    {activeFilters > 0 && (
                        <div className={cx('toolbarActions')}>
                            <button type="button" className={cx('btnGhost')} onClick={resetFilters}><i className="fas fa-xmark" aria-hidden="true" />Clear filters</button>
                        </div>
                    )}
                </div>

                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title="Unable to load attendance" description={error} onRetry={load} />
                ) : view === 'table' ? (
                    records.length === 0 ? (
                        <EmptyState title="No attendance records" description="No records match the selected filters." icon="fas fa-calendar-xmark" action={activeFilters > 0 ? <button type="button" className={cx('btnSecondary')} onClick={resetFilters}>Clear filters</button> : null} />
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
                            <h2>Recent late arrivals</h2>
                            <p>Employees who arrived after the standard start time.</p>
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
                                <span className={cx('lateTime')}>+{record.lateMinutes} min</span>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

function AttendanceTable({ records }) {
    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Employee</th>
                            <th>Department</th>
                            <th>Check in</th>
                            <th>Check out</th>
                            <th>Working hours</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {records.map((record) => (
                            <tr key={record.id}>
                                <td>{record.dateLabel}<span className={cx('formHint', 'blockHint')}>{record.weekday}</span></td>
                                <td><strong>{record.employeeName}</strong><span className={cx('formHint', 'blockHint')}>{record.employeeId}</span></td>
                                <td>{record.department}</td>
                                <td>{record.checkIn}{record.lateMinutes > 0 && <span className={cx('formHint', 'blockHint')}>+{record.lateMinutes} min</span>}</td>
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
                            <div><dt>Department</dt><dd>{record.department}</dd></div>
                            <div><dt>Check in</dt><dd>{record.checkIn}</dd></div>
                            <div><dt>Check out</dt><dd>{record.checkOut}</dd></div>
                            <div><dt>Working hours</dt><dd>{record.hours}</dd></div>
                        </dl>
                    </article>
                ))}
            </div>
        </>
    );
}

function AttendanceCalendar({ calendar, month, onShift }) {
    if (!calendar) return <LoadingState rows={4} />;
    const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    return (
        <div className={cx('calendarWrap')}>
            <div className={cx('calendarNav')}>
                <button type="button" className={cx('tableAction')} onClick={() => onShift(-1)} aria-label="Previous month"><i className="fas fa-chevron-left" aria-hidden="true" /></button>
                <strong>{monthLabel}</strong>
                <button type="button" className={cx('tableAction')} onClick={() => onShift(1)} aria-label="Next month"><i className="fas fa-chevron-right" aria-hidden="true" /></button>
            </div>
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
                                    {cell.present > 0 && <span className={cx('calendarChip', 'chip-success')}>{cell.present} present</span>}
                                    {cell.late > 0 && <span className={cx('calendarChip', 'chip-warning')}>{cell.late} late</span>}
                                    {cell.absent > 0 && <span className={cx('calendarChip', 'chip-danger')}>{cell.absent} absent</span>}
                                    {cell.onLeave > 0 && <span className={cx('calendarChip', 'chip-info')}>{cell.onLeave} leave</span>}
                                    {cell.remote > 0 && <span className={cx('calendarChip', 'chip-neutral')}>{cell.remote} remote</span>}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
