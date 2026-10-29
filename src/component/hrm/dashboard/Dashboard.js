import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { BarListChart, DonutChart, TrendChart } from '../common/charts';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

export default function Dashboard() {
    const { state, redirectLogin } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setData(await hrmService.getDashboardOverview());
        } catch (loadError) {
            setError('Unable to load the dashboard. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    if (loading) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow="Overview" title="Dashboard" description="A single view of workforce health across the organization." />
                <section className={cx('section')}><LoadingState rows={6} /></section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow="Overview" title="Dashboard" description="A single view of workforce health across the organization." />
                <section className={cx('section')}><ErrorState title="Unable to load the dashboard" description={error} onRetry={load} /></section>
            </div>
        );
    }

    const metrics = data?.metrics || {};

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow="Overview"
                title="Workforce dashboard"
                description="Headcount, attendance, leave and hiring signals in one place — updated from the HRM data layer."
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />Refresh</button>}
            />

            <div className={cx('metricGrid', 'metricGridEight')}>
                <MetricCard label="Total employees" value={metrics.totalEmployees ?? '-'} detail="All records" icon="fas fa-users" />
                <MetricCard label="Active employees" value={metrics.activeEmployees ?? '-'} detail="Currently active" icon="fas fa-user-check" tone="success" />
                <MetricCard label="New this month" value={metrics.newEmployees ?? '-'} detail="Recently joined" icon="fas fa-user-plus" tone="info" />
                <MetricCard label="On leave" value={metrics.onLeave ?? '-'} detail="Currently away" icon="fas fa-plane-departure" tone="warning" />
                <MetricCard label="Absent today" value={metrics.absentToday ?? '-'} detail="No attendance record" icon="fas fa-user-xmark" tone="danger" />
                <MetricCard label="Open positions" value={metrics.openPositions ?? '-'} detail="Actively hiring" icon="fas fa-briefcase" tone="info" />
                <MetricCard label="Pending requests" value={metrics.pendingRequests ?? '-'} detail="Leave awaiting approval" icon="fas fa-hourglass-half" tone="warning" />
                <MetricCard label="Pending reviews" value={metrics.pendingReviews ?? '-'} detail="Performance cycle" icon="fas fa-star" tone="primary" />
            </div>

            <div className={cx('chartGrid')}>
                <section className={cx('section', 'chartWide')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Employee growth</h2>
                            <p>Total headcount over the last seven months.</p>
                        </div>
                    </div>
                    <TrendChart data={data?.growth || []} ariaLabel="Total headcount by month" />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Department distribution</h2>
                            <p>How headcount is spread across teams.</p>
                        </div>
                    </div>
                    <DonutChart data={data?.departmentDistribution || []} ariaLabel="Employees per department" />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Attendance mix</h2>
                            <p>Recorded attendance status across the period.</p>
                        </div>
                    </div>
                    <BarListChart data={data?.attendanceBreakdown || []} ariaLabel="Attendance status distribution" />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Leave statistics</h2>
                            <p>Current request outcomes by status.</p>
                        </div>
                    </div>
                    <BarListChart data={data?.leaveStats || []} ariaLabel="Leave requests by status" />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Hiring pipeline</h2>
                            <p>Candidate volume by recruitment stage.</p>
                        </div>
                    </div>
                    <BarListChart data={data?.hiringPipeline || []} ariaLabel="Candidates per hiring stage" />
                </section>
            </div>

            <div className={cx('chartGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Upcoming &amp; pending leave</h2>
                            <p>Requests that need attention or are already approved.</p>
                        </div>
                        <a className={cx('btnSecondary')} href={routes.leaveManagement}>View all</a>
                    </div>
                    {data?.upcomingLeave?.length ? (
                        <ul className={cx('activityList')}>
                            {data.upcomingLeave.map((item) => (
                                <li className={cx('activityItem')} key={item.id}>
                                    <span className={cx('activityIcon', 'tone-info')}><i className="fas fa-plane" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}>
                                        <strong>{item.employeeName}</strong>
                                        <p>{item.type} &middot; {item.start} &rarr; {item.end} ({item.days} days)</p>
                                    </div>
                                    <StatusBadge status={item.status} />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState title="No leave activity" description="There are no upcoming or pending requests." icon="fas fa-plane-circle-exclamation" />
                    )}
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>Recent activity</h2>
                            <p>Latest changes across employee records.</p>
                        </div>
                    </div>
                    {data?.recentActivity?.length ? (
                        <ul className={cx('activityList')}>
                            {data.recentActivity.map((item) => (
                                <li className={cx('activityItem')} key={item.id}>
                                    <span className={cx('activityIcon', `tone-${item.tone}`)}><i className={item.icon} aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}>
                                        <strong>{item.type}</strong>
                                        <p>{item.detail}</p>
                                        <time>{item.date}</time>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState title="No recent activity" description="Changes to employee records will appear here." icon="fas fa-clock-rotate-left" />
                    )}
                </section>
            </div>
        </div>
    );
}
