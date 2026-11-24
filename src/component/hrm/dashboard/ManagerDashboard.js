import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatusBadge, WelcomeBanner } from '../common/ui';
import { BarListChart } from '../common/charts';
import { hrmService } from '../../../services/hrmService';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

/**
 * Local calendar date in `YYYY-MM-DD` — NOT `toISOString()`, which is UTC and
 * shifts the "today" filter a day off for users east of Greenwich after 17:00
 * local time (e.g. Vietnam, UTC+7).
 */
const formatToday = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export default function ManagerDashboard() {
    const { t } = useTranslation(['managerDashboard', 'translation']);
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);
    const department = state.account?.employee?.department || '';

    const [team, setTeam] = useState([]);
    const [attendance, setAttendance] = useState([]);
    const [pendingLeaves, setPendingLeaves] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        if (!department) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError('');
        try {
            const teamResult = await hrmService.getEmployeeDirectory({ department, pageSize: 500 });
            const members = Array.isArray(teamResult?.items) ? teamResult.items : [];
            setTeam(members);

            const attendanceResult = await hrmService.getAttendanceRecords({ date: formatToday(), department, pageSize: 500 });
            setAttendance(Array.isArray(attendanceResult?.items) ? attendanceResult.items : []);

            const leaveResult = await hrmService.getLeaveRequests({ status: 'Pending', pageSize: 200 });
            const memberIds = new Set(members.map((member) => member.id));
            const leaves = Array.isArray(leaveResult?.items) ? leaveResult.items : Array.isArray(leaveResult) ? leaveResult : [];
            setPendingLeaves(leaves.filter((item) => memberIds.has(item.employeeId)));
        } catch (loadError) {
            setError(t('errors.loadFailed'));
        } finally {
            setLoading(false);
        }
    }, [department, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const present = attendance.filter((item) => item.status === 'Present').length;
    const late = attendance.filter((item) => item.status === 'Late').length;
    const onLeave = attendance.filter((item) => item.status === 'On Leave').length;
    const absent = attendance.filter((item) => item.status === 'Absent').length;
    const remote = attendance.filter((item) => item.status === 'Working From Home').length;
    const attendanceBreakdown = [
        { name: t('attendance.present'), value: present },
        { name: t('attendance.lateArrivals'), value: late },
        { name: t('attendance.onLeave'), value: onLeave },
        { name: t('attendance.remote'), value: remote },
        { name: t('attendance.absent'), value: absent },
    ];

    const canViewAttendance = checkRolePermission(permissions, ['ATT_VIEW', 'ATTD_VIEW']);
    const canApproveLeave = checkRolePermission(permissions, ['REQ_APPROVALS', 'LEAVE_APPROVE', 'ADV_APPROVALS']);
    const canViewPerformance = checkRolePermission(permissions, ['PERF_VIEW']);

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

    if (!department) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('header.eyebrow')} title={t('header.title')} description={t('header.description')} />
                <section className={cx('section')}>
                    <EmptyState
                        title={t('empty.noTeamTitle')}
                        description={t('empty.noTeamDescription')}
                        icon="fas fa-people-group"
                    />
                </section>
            </div>
        );
    }

    return (
        <div className={cx('hrmPage')}>
            <WelcomeBanner
                eyebrow={t('header.eyebrow')}
                title={t('welcome.title', { department })}
                description={t('welcome.description')}
                icon="fas fa-people-group"
                tone="info"
                actions={<button type="button" className={cx('btnSecondary')} onClick={load}><i className="fas fa-rotate" aria-hidden="true" />{t('actions.refresh')}</button>}
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.teamMembers')} value={team.length} detail={t('metrics.inYourDepartment')} icon="fas fa-users" />
                <MetricCard label={t('metrics.presentToday')} value={present} detail={t('metrics.checkedIn')} icon="fas fa-user-check" tone="success" />
                <MetricCard label={t('metrics.lateToday')} value={late} detail={t('metrics.arrivedLate')} icon="fas fa-clock" tone="warning" />
                <MetricCard label={t('metrics.onLeaveToday')} value={onLeave} detail={t('metrics.awayFromWork')} icon="fas fa-plane-departure" tone="info" />
                <MetricCard label={t('metrics.absentToday')} value={absent} detail={t('metrics.noAttendanceRecord')} icon="fas fa-user-xmark" tone="danger" />
                <MetricCard label={t('metrics.pendingApprovals')} value={pendingLeaves.length} detail={t('metrics.leaveAwaitingReview')} icon="fas fa-hourglass-half" tone="warning" />
            </div>

            <div className={cx('employeeGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('team.title')}</h2>
                            <p>{t('team.description')}</p>
                        </div>
                    </div>
                    <Link className={cx('btnSecondary')} to={routes.userDirectory}>{t('actions.viewAll')}</Link>
                    {team.length ? (
                        <ul className={cx('activityList')}>
                            {team.slice(0, 8).map((member) => (
                                <li className={cx('activityItem')} key={member.id}>
                                    <span className={cx('activityIcon', 'tone-info')}><i className="fas fa-user" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}>
                                        <strong>{member.name}</strong>
                                        <p>{member.position} · {member.status}</p>
                                    </div>
                                    <StatusBadge status={member.status} />
                                </li>
                            ))
                        }
                        </ul>
                    ) : (
                        <EmptyState title={t('team.emptyTitle')} description={t('team.emptyDescription')} icon="fas fa-users-slash" />
                    )}
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('approvals.title')}</h2>
                            <p>{t('approvals.description')}</p>
                        </div>
                    </div>
                    {canApproveLeave && <Link className={cx('btnSecondary')} to={routes.leaveApprovals}>{t('actions.review')}</Link>}
                    {pendingLeaves.length ? (
                        <ul className={cx('activityList')}>
                            {pendingLeaves.slice(0, 6).map((item) => (
                                <li className={cx('activityItem')} key={item.id}>
                                    <span className={cx('activityIcon', 'tone-warning')}><i className="fas fa-plane" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}>
                                        <strong>{item.employeeName}</strong>
                                        <p>{item.type} · {item.start} → {item.end} ({t('activity.daysCount', { count: item.days })})</p>
                                    </div>
                                    <StatusBadge status={item.status} />
                                </li>
                            ))
                        }
                        </ul>
                    ) : (
                        <EmptyState title={t('approvals.emptyTitle')} description={t('approvals.emptyDescription')} icon="fas fa-circle-check" />
                    )}
                </section>
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('attendance.title')}</h2>
                        <p>{t('attendance.description')}</p>
                    </div>
                </div>
                {canViewAttendance && <Link className={cx('btnSecondary')} to={routes.attendance}>{t('actions.details')}</Link>}
                <div className={cx('chartHalf')}>
                    <BarListChart data={attendanceBreakdown} ariaLabel={t('attendance.breakdownAriaLabel')} />
                </div>
            </section>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('quickActions.title')}</h2>
                        <p>{t('quickActions.description')}</p>
                    </div>
                </div>
                <div className={cx('quickActionGrid')}>
                    <Link to={routes.leaveApprovals} className={cx('quickAction', 'tone-primary')}>
                        <span className={cx('quickActionIcon')}><i className="fas fa-clipboard-check" aria-hidden="true" /></span>
                        <span>{t('quickActions.reviewLeaveApprovals')}</span>
                        <i className="fas fa-arrow-right-long" aria-hidden="true" />
                    </Link>
                    {canViewAttendance && (
                        <Link to={routes.attendance} className={cx('quickAction', 'tone-info')}>
                            <span className={cx('quickActionIcon')}><i className="fas fa-calendar-check" aria-hidden="true" /></span>
                            <span>{t('quickActions.teamAttendance')}</span>
                            <i className="fas fa-arrow-right-long" aria-hidden="true" />
                        </Link>
                    )}
                    <Link to={routes.userDirectory} className={cx('quickAction', 'tone-neutral')}>
                        <span className={cx('quickActionIcon')}><i className="fas fa-address-book" aria-hidden="true" /></span>
                        <span>{t('quickActions.employeeDirectory')}</span>
                        <i className="fas fa-arrow-right-long" aria-hidden="true" />
                    </Link>
                    {canViewPerformance && (
                        <Link to={routes.performance} className={cx('quickAction', 'tone-success')}>
                            <span className={cx('quickActionIcon')}><i className="fas fa-chart-line" aria-hidden="true" /></span>
                            <span>{t('quickActions.teamPerformance')}</span>
                            <i className="fas fa-arrow-right-long" aria-hidden="true" />
                        </Link>
                    )}
                </div>
            </section>
        </div>
    );
}