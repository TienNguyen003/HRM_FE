import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, WelcomeBanner } from '../common/ui';
import { BarListChart } from '../common/charts';
import { hrmService } from '../../../services/hrmService';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

export default function SubAdminDashboard() {
    const { t } = useTranslation(['subAdminDashboard', 'translation']);
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);

    const canEmployees = checkRolePermission(permissions, ['USER_VIEW', 'EMP_VIEW', 'USER_ADD', 'EMP_ADD']);
    const canAttendance = checkRolePermission(permissions, ['ATT_VIEW', 'ATTD_VIEW']);
    const canLeave = checkRolePermission(permissions, ['REQ_VIEW', 'LEAVE_VIEW', 'REQ_APPROVALS', 'LEAVE_APPROVE']);
    const canRecruitment = checkRolePermission(permissions, ['REC_VIEW', 'REC_ADD', 'REC_EDIT']);
    const canPerformance = checkRolePermission(permissions, ['PERF_VIEW', 'PERF_ADD']);
    const canOrganization = checkRolePermission(permissions, ['ORG_VIEW', 'COMP_VIEW', 'OFF_VIEW']);

    const [employeeSummary, setEmployeeSummary] = useState(null);
    const [attendanceSummary, setAttendanceSummary] = useState(null);
    const [leaveSummary, setLeaveSummary] = useState(null);
    const [recruitmentSummary, setRecruitmentSummary] = useState(null);
    const [performance, setPerformance] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const tasks = [];
            if (canEmployees) tasks.push(hrmService.getEmployeeSummary().then(setEmployeeSummary).catch(() => setEmployeeSummary(null)));
            if (canAttendance) tasks.push(hrmService.getAttendanceSummary().then(setAttendanceSummary).catch(() => setAttendanceSummary(null)));
            if (canLeave) tasks.push(hrmService.getLeaveSummary().then(setLeaveSummary).catch(() => setLeaveSummary(null)));
            if (canRecruitment) tasks.push(hrmService.getRecruitmentSummary().then(setRecruitmentSummary).catch(() => setRecruitmentSummary(null)));
            if (canPerformance) tasks.push(hrmService.getPerformanceOverview().then(setPerformance).catch(() => setPerformance(null)));
            await Promise.all(tasks);
        } catch (loadError) {
            setError(t('errors.loadFailed'));
        } finally {
            setLoading(false);
        }
    }, [canAttendance, canEmployees, canLeave, canPerformance, canRecruitment, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const quickLinks = useMemo(() => {
        const links = [];
        if (canEmployees) links.push({ labelKey: 'quickLinks.employeeDirectory', icon: 'fas fa-users', to: routes.userDirectory, tone: 'info' });
        if (canAttendance) links.push({ labelKey: 'quickLinks.attendance', icon: 'fas fa-calendar-check', to: routes.attendance, tone: 'success' });
        if (canLeave) links.push({ labelKey: 'quickLinks.leaveManagement', icon: 'fas fa-plane-departure', to: routes.leaveManagement, tone: 'warning' });
        if (canRecruitment) links.push({ labelKey: 'quickLinks.recruitment', icon: 'fas fa-briefcase', to: routes.recruitment, tone: 'primary' });
        if (canPerformance) links.push({ labelKey: 'quickLinks.performance', icon: 'fas fa-chart-line', to: routes.performance, tone: 'info' });
        if (canOrganization) links.push({ labelKey: 'quickLinks.organization', icon: 'fas fa-sitemap', to: routes.organization, tone: 'neutral' });
        if (canLeave) links.push({ labelKey: 'quickLinks.leaveApprovals', icon: 'fas fa-clipboard-check', to: routes.leaveApprovals, tone: 'warning' });
        return links;
    }, [canAttendance, canEmployees, canLeave, canOrganization, canPerformance, canRecruitment]);

    if (loading) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('header.eyebrow')} title={t('header.title')} description={t('header.description')} />
                <section className={cx('section')}><LoadingState rows={6} /></section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('header.eyebrow')} title={t('header.title')} description={t('header.description')} />
                <section className={cx('section')}><ErrorState title={t('errors.loadTitle')} description={error} onRetry={load} /></section>
            </div>
        );
    }

    const hasAnyModule = quickLinks.length > 0;

    return (
        <div className={cx('hrmPage')}>
            <WelcomeBanner
                eyebrow={t('header.eyebrow')}
                title={t('header.title')}
                description={t('welcome.description')}
                icon="fas fa-layer-group"
                tone="neutral"
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />{t('actions.refresh')}</button>}
            />

            {hasAnyModule ? (
                <>
                    <div className={cx('metricGrid', 'metricGridCompact')}>
                        {canEmployees && employeeSummary && (
                            <>
                                <MetricCard label={t('metrics.totalEmployees')} value={employeeSummary.total ?? '-'} detail={t('metrics.allRecords')} icon="fas fa-users" />
                                <MetricCard label={t('metrics.active')} value={employeeSummary.active ?? '-'} detail={t('metrics.currentlyActive')} icon="fas fa-user-check" tone="success" />
                                <MetricCard label={t('metrics.onLeave')} value={employeeSummary.onLeave ?? '-'} detail={t('metrics.currentlyAway')} icon="fas fa-plane-departure" tone="warning" />
                            </>
                        )}
                        {canAttendance && attendanceSummary && (
                            <>
                                <MetricCard label={t('metrics.presentToday')} value={attendanceSummary.present ?? '-'} detail={t('metrics.checkedIn')} icon="fas fa-user-check" tone="success" />
                                <MetricCard label={t('metrics.lateToday')} value={attendanceSummary.late ?? '-'} detail={t('metrics.arrivedLate')} icon="fas fa-clock" tone="warning" />
                                <MetricCard label={t('metrics.absentToday')} value={attendanceSummary.absent ?? '-'} detail={t('metrics.noRecord')} icon="fas fa-user-xmark" tone="danger" />
                            </>
                        )}
                        {canLeave && leaveSummary && (
                            <MetricCard label={t('metrics.pendingLeave')} value={leaveSummary.pending ?? '-'} detail={t('metrics.awaitingApproval')} icon="fas fa-hourglass-half" tone="warning" />
                        )}
                        {canRecruitment && recruitmentSummary && (
                            <MetricCard label={t('metrics.openPositions')} value={recruitmentSummary.openPositions ?? '-'} detail={t('metrics.activelyHiring')} icon="fas fa-briefcase" tone="info" />
                        )}
                        {canPerformance && performance?.goals && (
                            <MetricCard label={t('metrics.goals')} value={Array.isArray(performance.goals) ? performance.goals.length : 0} detail={t('metrics.goalsDetail')} icon="fas fa-bullseye" tone="primary" />
                        )}
                    </div>

                    {canRecruitment && Array.isArray(recruitmentSummary?.pipeline) && (
                        <section className={cx('section')}>
                            <div className={cx('sectionHeader')}>
                                <div>
                                    <h2>{t('pipeline.title')}</h2>
                                    <p>{t('pipeline.description')}</p>
                                </div>
                            </div>
                            <Link className={cx('btnSecondary')} to={routes.recruitment}>{t('actions.openRecruitment')}</Link>
                            <div className={cx('chartHalf')}>
                                <BarListChart data={recruitmentSummary.pipeline} ariaLabel={t('pipeline.ariaLabel')} />
                            </div>
                        </section>
                    )}

                    <section className={cx('section')}>
                        <div className={cx('sectionHeader')}>
                            <div>
                                <h2>{t('modules.title')}</h2>
                                <p>{t('modules.description')}</p>
                            </div>
                        </div>
                        <div className={cx('quickActionGrid')}>
                            {quickLinks.map((link) => (
                                <Link key={link.labelKey} to={link.to} className={cx('quickAction', `tone-${link.tone}`)}>
                                    <span className={cx('quickActionIcon')}><i className="fas fa-users" aria-hidden="true" /></span>
                                    <span>{t(link.labelKey)}</span>
                                    <i className="fas fa-arrow-right-long" aria-hidden="true" />
                                </Link>
                            ))}
                        </div>
                    </section>
                </>
            ) : (
                <section className={cx('section')}>
                    <EmptyState
                        title={t('empty.noModulesTitle')}
                        description={t('empty.noModulesDescription')}
                        icon="fas fa-lock"
                    />
                </section>
            )}
        </div>
    );
}