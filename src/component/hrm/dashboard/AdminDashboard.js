import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatusBadge, WelcomeBanner } from '../common/ui';
import { TrendChart, DonutChart, BarListChart } from '../common/charts';
import { hrmService } from '../../../services/hrmService';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

export default function AdminDashboard() {
    const { t } = useTranslation(['adminDashboard', 'translation']);
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);
    const canAddEmployee = checkRolePermission(permissions, ['USER_ADD', 'EMP_ADD']);
    const canApproveLeave = checkRolePermission(permissions, ['REQ_APPROVALS', 'LEAVE_APPROVE']);
    const canManageRoles = checkRolePermission(permissions, ['PERM_ADD', 'PERM_VIEW']);
    const [data, setData] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [overview, notificationItems, unread] = await Promise.all([
                hrmService.getDashboardOverview(),
                hrmService.getNotifications().catch(() => []),
                hrmService.getUnreadNotificationCount().catch(() => 0),
            ]);
            setData(overview);
            setNotifications(Array.isArray(notificationItems) ? notificationItems.slice(0, 5) : []);
            setUnreadCount(typeof unread === 'number' ? unread : Number(unread?.count || unread?.result || 0));
        } catch (loadError) {
            setError(t('errors.loadFailed'));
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
                <PageHeader eyebrow={t('header.eyebrow')} title={t('header.title')} description={t('header.description')} />
                <section className={cx('section')}>
                    <LoadingState rows={6} />
                </section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('header.eyebrow')} title={t('header.title')} description={t('header.description')} />
                <section className={cx('section')}>
                    <ErrorState title={t('errors.loadTitle')} description={error} onRetry={load} />
                </section>
            </div>
        );
    }

    const metrics = data?.metrics || {};

    // The greeting band replaces the plain page header on this screen: one
    // calm block carries the greeting, the context and the primary action.
    const adminName = state.account?.employee?.name || state.account?.username || t('roles.administrator');
    const hour = new Date().getHours();
    const greeting = hour < 12 ? t('greeting.morning') : hour < 18 ? t('greeting.afternoon') : t('greeting.evening');

    return (
        <div className={cx('hrmPage')}>
            <WelcomeBanner
                eyebrow={t('header.eyebrow')}
                title={t('greeting.title', { greeting, name: adminName })}
                description={t('welcome.description')}
                icon="fas fa-chart-column"
                actions={
                    <button type="button" className={cx('btnSecondary')} onClick={load}>
                        <i className="fas fa-rotate" aria-hidden="true" />
                        {t('actions.refresh')}
                    </button>
                }
            />

            <div className={cx('metricGrid', 'metricGridEight')}>
                <MetricCard label={t('metrics.totalEmployees')} value={metrics.totalEmployees ?? '-'} detail={t('metrics.allRecords')} icon="fas fa-users" />
                <MetricCard
                    label={t('metrics.activeEmployees')}
                    value={metrics.activeEmployees ?? '-'}
                    detail={t('metrics.currentlyActive')}
                    icon="fas fa-user-check"
                    tone="success"
                />
                <MetricCard
                    label={t('metrics.newThisMonth')}
                    value={metrics.newEmployees ?? '-'}
                    detail={t('metrics.recentlyJoined')}
                    icon="fas fa-user-plus"
                    tone="info"
                />
                <MetricCard
                    label={t('metrics.onLeave')}
                    value={metrics.onLeave ?? '-'}
                    detail={t('metrics.currentlyAway')}
                    icon="fas fa-plane-departure"
                    tone="warning"
                />
                <MetricCard
                    label={t('metrics.absentToday')}
                    value={metrics.absentToday ?? '-'}
                    detail={t('metrics.noAttendanceRecord')}
                    icon="fas fa-user-xmark"
                    tone="danger"
                />
                <MetricCard
                    label={t('metrics.openPositions')}
                    value={metrics.openPositions ?? '-'}
                    detail={t('metrics.activelyHiring')}
                    icon="fas fa-briefcase"
                    tone="info"
                />
                <MetricCard
                    label={t('metrics.pendingRequests')}
                    value={metrics.pendingRequests ?? '-'}
                    detail={t('metrics.leaveAwaitingApproval')}
                    icon="fas fa-hourglass-half"
                    tone="warning"
                />
                <MetricCard
                    label={t('metrics.pendingReviews')}
                    value={metrics.pendingReviews ?? '-'}
                    detail={t('metrics.performanceCycle')}
                    icon="fas fa-star"
                    tone="primary"
                />
            </div>

            <section className={cx('section')} style={{ marginBottom: '2.4rem' }}>
                <div className={cx('sectionHeader')}>
                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h2>{t('quickActions.title')}</h2> <span style={{ color: 'var(--hrm-muted)' }}>|</span>
                        <p style={{ margin: 0 }}>{t('quickActions.description')}</p>
                    </div>
                </div>
                <div className={cx('quickActionGrid')}>
                    {canAddEmployee && (
                        <Link to={routes.userCreate} className={cx('quickAction', 'tone-info')}>
                            <span className={cx('quickActionIcon')}>
                                <i className="fas fa-user-plus" aria-hidden="true" />
                            </span>
                            <span>{t('quickActions.addEmployee')}</span>
                            <i className="fas fa-arrow-right-long" aria-hidden="true" />
                        </Link>
                    )}
                    {canApproveLeave && (
                        <Link to={routes.leaveApprovals} className={cx('quickAction', 'tone-warning')}>
                            <span className={cx('quickActionIcon')}>
                                <i className="fas fa-clipboard-check" aria-hidden="true" />
                            </span>
                            <span>{t('quickActions.reviewLeaveApprovals')}</span>
                            <i className="fas fa-arrow-right-long" aria-hidden="true" />
                        </Link>
                    )}
                    <Link to={routes.reports} className={cx('quickAction', 'tone-primary')}>
                        <span className={cx('quickActionIcon')}>
                            <i className="fas fa-chart-column" aria-hidden="true" />
                        </span>
                        <span>{t('quickActions.viewReports')}</span>
                        <i className="fas fa-arrow-right-long" aria-hidden="true" />
                    </Link>
                    {canManageRoles && (
                        <Link to={routes.role} className={cx('quickAction', 'tone-neutral')}>
                            <span className={cx('quickActionIcon')}>
                                <i className="fas fa-user-shield" aria-hidden="true" />
                            </span>
                            <span>{t('quickActions.manageRoles')}</span>
                            <i className="fas fa-arrow-right-long" aria-hidden="true" />
                        </Link>
                    )}
                </div>
            </section>

            <div className={cx('chartGrid')}>
                <section className={cx('section', 'chartWide')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('charts.employeeGrowth')}</h2>
                            <p>{t('charts.employeeGrowthDescription')}</p>
                        </div>
                    </div>
                    <TrendChart data={data?.growth || []} ariaLabel={t('charts.employeeGrowthAriaLabel')} />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('charts.departmentDistribution')}</h2>
                            <p>{t('charts.departmentDistributionDescription')}</p>
                        </div>
                    </div>
                    <DonutChart data={data?.departmentDistribution || []} ariaLabel={t('charts.employeesPerDepartmentAriaLabel')} />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('charts.attendanceMix')}</h2>
                            <p>{t('charts.attendanceMixDescription')}</p>
                        </div>
                    </div>
                    <BarListChart data={data?.attendanceBreakdown || []} ariaLabel={t('charts.attendanceMixAriaLabel')} />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('charts.leaveStatistics')}</h2>
                            <p>{t('charts.leaveStatisticsDescription')}</p>
                        </div>
                    </div>
                    <BarListChart data={data?.leaveStats || []} ariaLabel={t('charts.leaveStatisticsAriaLabel')} />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('charts.hiringPipeline')}</h2>
                            <p>{t('charts.hiringPipelineDescription')}</p>
                        </div>
                    </div>
                    <BarListChart data={data?.hiringPipeline || []} ariaLabel={t('charts.hiringPipelineAriaLabel')} />
                </section>
            </div>

            <div className={cx('chartGrid')} style={{ marginTop: '2.4rem' }}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('leave.upcomingTitle')}</h2>
                            <p>{t('leave.upcomingDescription')}</p>
                        </div>
                        <Link className={cx('btnSecondary')} to={routes.leaveManagement}>
                            {t('actions.viewAll')}
                        </Link>
                    </div>
                    {data?.upcomingLeave?.length ? (
                        <ul className={cx('activityList')}>
                            {data.upcomingLeave.map((item) => (
                                <li className={cx('activityItem')} key={item.id}>
                                    <span className={cx('activityIcon', 'tone-info')}>
                                        <i className="fas fa-plane" aria-hidden="true" />
                                    </span>
                                    <div className={cx('activityContent')}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                                            <strong>{item.employeeName}</strong>
                                            <StatusBadge status={item.status} />
                                        </div>
                                        <p>
                                            {item.type} &middot; {item.start} &rarr; {item.end} ({t('activity.daysCount', { count: item.days })})
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState title={t('leave.noActivityTitle')} description={t('leave.noActivityDescription')} icon="fas fa-plane-circle-exclamation" />
                    )}
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('activity.recentTitle')}</h2>
                            <p>{t('activity.recentDescription')}</p>
                        </div>
                    </div>
                    {data?.recentActivity?.length ? (
                        <ul className={cx('activityList')}>
                            {data.recentActivity.map((item) => (
                                <li className={cx('activityItem')} key={item.id}>
                                    <span className={cx('activityIcon', 'tone-' + item.tone)}>
                                        <i className={item.icon} aria-hidden="true" />
                                    </span>
                                    <div className={cx('activityContent')}>
                                        <strong>{item.type}</strong>
                                        <p>{item.detail}</p>
                                        <time>{item.date}</time>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState title={t('activity.noRecentTitle')} description={t('activity.noRecentDescription')} icon="fas fa-clock-rotate-left" />
                    )}
                </section>
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('notifications.title')}</h2>
                        <p>{t('notifications.unreadDescription', { count: unreadCount })}</p>
                    </div>
                    <Link className={cx('btnSecondary')} to={routes.notifications}>
                        {t('actions.viewAll')}
                    </Link>
                </div>
                {notifications.length ? (
                    <ul className={cx('activityList')}>
                        {notifications.map((item) => (
                            <li className={cx('activityItem')} key={item.id}>
                                <span className={cx('activityIcon', 'tone-' + (item.tone || 'info'))}>
                                    <i className={item.icon || 'fas fa-bell'} aria-hidden="true" />
                                </span>
                                <div className={cx('activityContent')}>
                                    <strong>{item.title || item.type || t('notifications.fallbackTitle')}</strong>
                                    <p>{item.message || item.detail || ''}</p>
                                    <time>{item.date || item.createdAt || ''}</time>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EmptyState title={t('notifications.emptyTitle')} description={t('notifications.emptyDescription')} icon="fas fa-bell-slash" />
                )}
            </section>
        </div>
    );
}
