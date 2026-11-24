import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { BarListChart, DonutChart, TrendChart } from '../common/charts';
import { ErrorState, LoadingState, MetricCard, PageHeader } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

export default function Reports() {
    const { t } = useTranslation(['reports', 'translation']);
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
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [t]);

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
                <PageHeader eyebrow={t('eyebrow')} title={t('titleBrief')} description={t('descriptionBrief')} />
                <section className={cx('section')}><LoadingState rows={6} /></section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('eyebrow')} title={t('titleBrief')} description={t('descriptionBrief')} />
                <section className={cx('section')}><ErrorState title={t('states.errorTitle')} description={error} onRetry={load} /></section>
            </div>
        );
    }

    const metrics = data?.metrics || {};

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />{t('actions.refresh')}</button>}
            />

            <div className={cx('metricGrid', 'metricGridEight')}>
                <MetricCard label={t('metrics.totalEmployees')} value={metrics.totalEmployees ?? '-'} detail={t('metrics.totalEmployeesDetail')} icon="fas fa-users" />
                <MetricCard label={t('metrics.active')} value={metrics.activeEmployees ?? '-'} detail={t('metrics.activeDetail')} icon="fas fa-user-check" tone="success" />
                <MetricCard label={t('metrics.onLeave')} value={metrics.onLeave ?? '-'} detail={t('metrics.onLeaveDetail')} icon="fas fa-plane-departure" tone="warning" />
                <MetricCard label={t('metrics.inactive')} value={metrics.inactive ?? '-'} detail={t('metrics.inactiveDetail')} icon="fas fa-user-slash" tone="danger" />
                <MetricCard label={t('metrics.openPositions')} value={metrics.openPositions ?? '-'} detail={t('metrics.openPositionsDetail')} icon="fas fa-briefcase" tone="info" />
                <MetricCard label={t('metrics.candidates')} value={metrics.totalCandidates ?? '-'} detail={t('metrics.hiredCount', { count: metrics.hiredCandidates ?? 0 })} icon="fas fa-user-tie" tone="info" />
                <MetricCard label={t('metrics.pendingLeave')} value={metrics.pendingLeave ?? '-'} detail={t('metrics.approvedDaysCount', { count: metrics.approvedLeaveDays ?? 0 })} icon="fas fa-calendar-check" tone="warning" />
                <MetricCard label={t('metrics.pendingReviews')} value={metrics.pendingReviews ?? '-'} detail={t('metrics.goalsDoneCount', { count: metrics.completedGoals ?? 0 })} icon="fas fa-star" tone="primary" />
            </div>

            <div className={cx('chartGrid')} style={{ marginBottom: '2.4rem'}}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.headcountTrend.title')}</h2><p>{t('sections.headcountTrend.description')}</p></div></div>
                    <TrendChart data={data?.growth || []} ariaLabel={t('sections.headcountTrend.ariaLabel')} />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.byDepartment.title')}</h2><p>{t('sections.byDepartment.description')}</p></div></div>
                    <DonutChart data={data?.departmentDistribution || []} ariaLabel={t('sections.byDepartment.ariaLabel')} />
                </section>
            </div>

            <div className={cx('chartGrid')} style={{ marginBottom: '2.4rem'}}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.byLocation.title')}</h2><p>{t('sections.byLocation.description')}</p></div></div>
                    <BarListChart data={data?.locationDistribution || []} ariaLabel={t('sections.byLocation.ariaLabel')} />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.employmentType.title')}</h2><p>{t('sections.employmentType.description')}</p></div></div>
                    <BarListChart data={data?.employmentTypeDistribution || []} ariaLabel={t('sections.employmentType.ariaLabel')} />
                </section>
            </div>

            <div className={cx('chartGrid')} style={{ marginBottom: '2.4rem'}}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.attendance.title')}</h2><p>{t('sections.attendance.description')}</p></div></div>
                    <DonutChart data={data?.attendanceBreakdown || []} ariaLabel={t('sections.attendance.ariaLabel')} />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.leave.title')}</h2><p>{t('sections.leave.description')}</p></div></div>
                    <BarListChart data={data?.leaveStats || []} ariaLabel={t('sections.leave.ariaLabel')} />
                </section>
            </div>

            <div className={cx('chartGrid')} style={{ marginBottom: '2.4rem'}}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.hiringPipeline.title')}</h2><p>{t('sections.hiringPipeline.description')}</p></div></div>
                    <BarListChart data={data?.hiringPipeline || []} ariaLabel={t('sections.hiringPipeline.ariaLabel')} />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.performanceGoals.title')}</h2><p>{t('sections.performanceGoals.description')}</p></div></div>
                    <BarListChart data={data?.goalStatusDistribution || []} ariaLabel={t('sections.performanceGoals.ariaLabel')} />
                </section>
            </div>

            <div className={cx('chartGrid')} style={{ marginBottom: '2.4rem'}}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.reviews.title')}</h2><p>{t('sections.reviews.description')}</p></div></div>
                    <BarListChart data={data?.reviewStatusDistribution || []} ariaLabel={t('sections.reviews.ariaLabel')} />
                </section>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}><div><h2>{t('sections.kpis.title')}</h2><p>{t('sections.kpis.description')}</p></div></div>
                    <BarListChart data={data?.kpiStatusDistribution || []} ariaLabel={t('sections.kpis.ariaLabel')} />
                </section>
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}><div><h2>{t('sections.lateArrivals.title')}</h2><p>{t('sections.lateArrivals.description')}</p></div></div>
                <BarListChart data={data?.lateByDepartment || []} ariaLabel={t('sections.lateArrivals.ariaLabel')} />
            </section>
        </div>
    );
}