import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { BarListChart, DonutChart, TrendChart } from '../common/charts';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

export default function Reports() {
    const { state, redirectLogin } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setData(await hrmService.getReportsOverview());
        } catch (loadError) {
            setError('Unable to load reports. Please try again.');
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
                <PageHeader eyebrow="Reports & analytics" title="HR reports" description="Workforce insights across people, attendance, leave and hiring." />
                <section className={cx('section')}><LoadingState rows={6} /></section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow="Reports & analytics" title="HR reports" description="Workforce insights across people, attendance, leave and hiring." />
                <section className={cx('section')}><ErrorState title="Unable to load reports" description={error} onRetry={load} /></section>
            </div>
        );
    }

    const metrics = data?.metrics || {};

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow="Reports & analytics"
                title="HR reports & analytics"
                description="A consolidated view of workforce health, attendance, leave, recruitment and performance."
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />Refresh</button>}
            />

            <div className={cx('metricGrid', 'metricGridEight')}>
                <MetricCard label="Total employees" value={metrics.totalEmployees ?? '-'} detail="All records" icon="fas fa-users" />
                <MetricCard label="Active" value={metrics.activeEmployees ?? '-'} detail="Currently active" icon="fas fa-user-check" tone="success" />
                <MetricCard label="On leave" value={metrics.onLeave ?? '-'} detail="Currently away" icon="fas fa-plane-departure" tone="warning" />
                <MetricCard label="Inactive" value={metrics.inactive ?? '-'} detail="No longer active" icon="fas fa-user-slash" tone="danger" />
                <MetricCard label="Open positions" value={metrics.openPositions ?? '-'} detail="Actively hiring" icon="fas fa-briefcase" tone="info" />
                <MetricCard label="Candidates" value={metrics.totalCandidates ?? '-'} detail={`${metrics.hiredCandidates ?? 0} hired`} icon="fas fa-user-tie" tone="info" />
                <MetricCard label="Pending leave" value={metrics.pendingLeave ?? '-'} detail={`${metrics.approvedLeaveDays ?? 0} approved days`} icon="fas fa-calendar-check" tone="warning" />
                <MetricCard label="Pending reviews" value={metrics.pendingReviews ?? '-'} detail={`${metrics.completedGoals ?? 0} goals done`} icon="fas fa-star" tone="primary" />
            </div>

            <div className={cx('chartGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>Headcount trend</h2><p>Monthly employee growth.</p></div></div>
                    <TrendChart data={data?.growth || []} ariaLabel="Employee growth trend" />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>By department</h2><p>Headcount distribution.</p></div></div>
                    <DonutChart data={data?.departmentDistribution || []} ariaLabel="Headcount by department" />
                </section>
            </div>

            <div className={cx('chartGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>By location</h2><p>Workforce by office.</p></div></div>
                    <BarListChart data={data?.locationDistribution || []} ariaLabel="Headcount by location" />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>Employment type</h2><p>Contract mix.</p></div></div>
                    <BarListChart data={data?.employmentTypeDistribution || []} ariaLabel="Employment type distribution" />
                </section>
            </div>

            <div className={cx('chartGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>Attendance</h2><p>Status breakdown.</p></div></div>
                    <DonutChart data={data?.attendanceBreakdown || []} ariaLabel="Attendance breakdown" />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>Leave</h2><p>Request status.</p></div></div>
                    <BarListChart data={data?.leaveStats || []} ariaLabel="Leave status breakdown" />
                </section>
            </div>

            <div className={cx('chartGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>Hiring pipeline</h2><p>Candidates by stage.</p></div></div>
                    <BarListChart data={data?.hiringPipeline || []} ariaLabel="Hiring pipeline" />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>Performance goals</h2><p>Goal status.</p></div></div>
                    <BarListChart data={data?.goalStatusDistribution || []} ariaLabel="Goal status distribution" />
                </section>
            </div>

            <div className={cx('chartGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>Reviews</h2><p>Review status.</p></div></div>
                    <BarListChart data={data?.reviewStatusDistribution || []} ariaLabel="Review status distribution" />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>KPIs</h2><p>KPI status.</p></div></div>
                    <BarListChart data={data?.kpiStatusDistribution || []} ariaLabel="KPI status distribution" />
                </section>
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}><div><h2>Late arrivals by department</h2><p>Attendance risk.</p></div></div>
                <BarListChart data={data?.lateByDepartment || []} ariaLabel="Late arrivals by department" />
            </section>
        </div>
    );
}
