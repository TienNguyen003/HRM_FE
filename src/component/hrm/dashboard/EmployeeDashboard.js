import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { MetricCard, PageHeader, StatusBadge, EmptyState, ErrorState, LoadingState, ProgressBar, Avatar } from '../common/ui';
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

const greetingFor = (date = new Date()) => {
    const hour = date.getHours();
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';
    return 'evening';
};

const initialsOf = (name = '') =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('') || 'U';

export default function EmployeeDashboard() {
    const { t } = useTranslation(['employeeDashboard', 'translation']);
    const { i18n } = useTranslation();
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const employeeId = state.account?.employee?.id || state.account?.id || '';
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);
    const canRequestLeave = checkRolePermission(permissions, ['REQ_ADD', 'LEAVE_CREATE']);
    const canViewSalary = checkRolePermission(permissions, ['SAFI_VIEW', 'SAUP_VIEW', 'SALA_VIEW', 'CATG_VIEW', 'CALC_VIEW']);

    const [employee, setEmployee] = useState(state.account?.employee || null);
    const [attendance, setAttendance] = useState(null);
    const [leaveBalance, setLeaveBalance] = useState(null);
    const [leaveRequests, setLeaveRequests] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [checking, setChecking] = useState(false);

    const today = formatToday();
    // Follow the app language instead of hard-coding a locale.
    const todayLabel = new Date().toLocaleDateString(i18n.language || 'en-GB', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            if (employeeId) {
                try {
                    const result = await hrmService.getEmployeeById(employeeId);
                    if (result) setEmployee((current) => ({ ...current, ...result }));
                } catch {
                    // Keep the account employee data when the profile endpoint is unavailable.
                }

                try {
                    const records = await hrmService.getAttendanceRecords({ date: today, employeeId, pageSize: 10 });
                    const items = Array.isArray(records?.items) ? records.items : Array.isArray(records) ? records : [];
                    setAttendance(items[0] || null);
                } catch {
                    setAttendance(null);
                }

                try {
                    const balances = await hrmService.getLeaveBalances(employeeId);
                    const list = Array.isArray(balances) ? balances : balances ? [balances] : [];
                    setLeaveBalance(list[0] || null);
                } catch {
                    setLeaveBalance(null);
                }

                try {
                    const leaves = await hrmService.getLeaveRequests({ employeeId, pageSize: 5 });
                    const items = Array.isArray(leaves?.items) ? leaves.items : Array.isArray(leaves) ? leaves : [];
                    setLeaveRequests(items);
                } catch {
                    setLeaveRequests([]);
                }
            }

            try {
                const items = await hrmService.getNotifications();
                setNotifications(Array.isArray(items) ? items.slice(0, 5) : []);
            } catch {
                setNotifications([]);
            }

            try {
                const count = await hrmService.getUnreadNotificationCount();
                setUnreadCount(typeof count === 'number' ? count : Number(count?.count || count?.result || 0));
            } catch {
                setUnreadCount(0);
            }
        } catch (loadError) {
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [employeeId, today, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const handleCheckIn = async () => {
        if (!employeeId || checking) return;
        setChecking(true);
        try {
            await hrmService.checkIn(employeeId);
            toast.success(t('toasts.checkedIn'));
            await load();
        } catch {
            toast.error(t('toasts.checkInError'));
        } finally {
            setChecking(false);
        }
    };

    const handleCheckOut = async () => {
        if (!employeeId || checking) return;
        setChecking(true);
        try {
            await hrmService.checkOut(employeeId);
            toast.success(t('toasts.checkedOut'));
            await load();
        } catch {
            toast.error(t('toasts.checkOutError'));
        } finally {
            setChecking(false);
        }
    };

    const name = employee?.name || state.account?.employee?.name || state.account?.username || t('nameFallback');
    const initials = initialsOf(name);
    const annual = leaveBalance?.annual || {};
    const leaveRemaining = Math.max(0, (annual.total || 0) - (annual.used || 0) - (annual.pending || 0));

    const quickActions = useMemo(
        () =>
            [
                canRequestLeave && { label: t('actions.requestLeave'), icon: 'fas fa-plane-departure', to: routes.leaveCreate, tone: 'primary' },
                { label: t('actions.myAttendance'), icon: 'fas fa-calendar-check', to: routes.attendance, tone: 'info' },
                canViewSalary && { label: t('actions.mySalary'), icon: 'fas fa-money-bill-wave', to: routes.salary, tone: 'success' },
                { label: t('actions.myProfile'), icon: 'fas fa-user-pen', to: routes.userEdit.replace(':name', state.account?.id || employeeId || ''), tone: 'neutral' },
                { label: t('actions.changePassword'), icon: 'fas fa-key', to: routes.userChangePass, tone: 'neutral' },
                { label: t('actions.notifications'), icon: 'fas fa-bell', to: routes.notifications, tone: 'warning' },
            ].filter(Boolean),
        [canRequestLeave, canViewSalary, employeeId, state.account?.id, t],
    );

    if (loading) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('eyebrow')} title={t('loadingDescription')} description={t('description')} />
                <section className={cx('section')}><LoadingState rows={6} /></section>
            </div>
        );
    }

    if (error) {
        return (
            <div className={cx('hrmPage')}>
                <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
                <section className={cx('section')}><ErrorState title={t('errors.loadTitle')} description={error} onRetry={load} /></section>
            </div>
        );
    }

    const greetingKey = greetingFor();
    const greetingText = t(`greeting.${greetingKey}`);

    return (
        <div className={cx('hrmPage')}>
            <section className={cx('section', 'employeeWelcome')}>
                <div className={cx('employeeWelcomeMain')}>
                    <span className={cx('employeeAvatar')} aria-hidden="true">{initials}</span>
                    <div>
                        <p className={cx('employeeEyebrow')}>{greetingText}, {name}</p>
                        <h1 className={cx('employeeTitle')}>{t('welcome')}</h1>
                        <p className={cx('employeeDescription')}>
                            {employee?.position || t('employee')}
                            {employee?.department ? ` · ${employee.department}` : ''}
                            {employee?.location ? ` · ${employee.location}` : ''}
                        </p>
                    </div>
                </div>
                <div className={cx('employeeWelcomeMeta')}>
                    <span><i className="far fa-calendar" aria-hidden="true" /> {todayLabel}</span>
                    {employee?.status && <StatusBadge status={employee.status} />}
                </div>
            </section>

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard
                    label={t('today.attendance')}
                    value={attendance?.status || t('today.noCheckIn')}
                    detail={attendance?.checkIn && attendance.checkIn !== '--' ? t('today.checkInDetail', { time: attendance.checkIn }) : t('today.noCheckIn')}
                    icon="fas fa-fingerprint"
                    tone={attendance?.status === 'Present' ? 'success' : attendance?.status === 'Late' ? 'warning' : 'neutral'}
                />
                <MetricCard
                    label={t('leaveBalance.label')}
                    value={leaveRemaining}
                    detail={t('leaveBalance.detail', { used: annual.used || 0, pending: annual.pending || 0 })}
                    icon="fas fa-plane-departure"
                    tone="info"
                />
                <MetricCard
                    label={t('pendingRequests.label')}
                    value={leaveRequests.filter((item) => item.status === 'Pending').length}
                    detail={t('pendingRequests.detail')}
                    icon="fas fa-hourglass-half"
                    tone="warning"
                />
                <MetricCard
                    label={t('unreadNotifications.label')}
                    value={unreadCount}
                    detail={t('unreadNotifications.detail')}
                    icon="fas fa-bell"
                    tone="primary"
                />
            </div>

            <div className={cx('employeeGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('myWorkToday.title')}</h2>
                            <p>{t('myWorkToday.subtitle')}</p>
                        </div>
                    </div>
                    {attendance ? (
                        <div className={cx('attendanceSummary')}>
                            <div className={cx('attendanceRow')}>
                                <span>{t('today.status')}</span>
                                <StatusBadge status={attendance.status} />
                            </div>
                            <div className={cx('attendanceRow')}>
                                <span>{t('today.checkIn')}</span>
                                <strong>{attendance.checkIn || '--'}</strong>
                            </div>
                            <div className={cx('attendanceRow')}>
                                <span>{t('today.checkOut')}</span>
                                <strong>{attendance.checkOut || '--'}</strong>
                            </div>
                            <div className={cx('attendanceRow')}>
                                <span>{t('today.workingHours')}</span>
                                <strong>{attendance.hours || t('today.noWorkingHours')}</strong>
                            </div>
                        </div>
                    ) : (
                        <EmptyState
                            title={t('today.noRecordTitle')}
                            description={t('today.noRecordDesc')}
                            icon="fas fa-calendar-day"
                        />
                    )}
                    <div className={cx('employeeActions')}>
                        <button
                            type="button"
                            className={cx('btnPrimary')}
                            onClick={handleCheckIn}
                            disabled={checking || Boolean(attendance?.checkIn && attendance.checkIn !== '--')}
                        >
                            {checking && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            <i className="fas fa-right-to-bracket" aria-hidden="true" />{t('actions.checkIn')}
                        </button>
                        <button
                            type="button"
                            className={cx('btnSecondary')}
                            onClick={handleCheckOut}
                            disabled={checking || !attendance || attendance.checkOut !== '--'}
                        >
                            {checking && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            <i className="fas fa-right-from-bracket" aria-hidden="true" />{t('actions.checkOut')}
                        </button>
                    </div>
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('quickActions.title')}</h2>
                            <p>{t('quickActions.subtitle')}</p>
                        </div>
                    </div>
                    <div className={cx('quickActionGrid')}>
                        {quickActions.map((action) => (
                            <Link key={action.label} to={action.to} className={cx('quickAction', 'tone-' + action.tone)}>
                                <span className={cx('quickActionIcon')}><i className={action.icon} aria-hidden="true" /></span>
                                <span>{action.label}</span>
                                <i className="fas fa-arrow-right-long" aria-hidden="true" />
                            </Link>
                        ))}
                    </div>
                </section>
            </div>

            <div className={cx('employeeGrid')}>
                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('myInformation.title')}</h2>
                            <p>{t('myInformation.subtitle')}</p>
                        </div>
                    </div>
                    <div className={cx('infoGrid')}>
                        {employee ? (
                            <div>
                                <div><span>{t('myInformation.name')}</span><strong>{employee.name}</strong></div>
                                <div><span>{t('myInformation.position')}</span><strong>{employee.position || '-'}</strong></div>
                                <div><span>{t('myInformation.department')}</span><strong>{employee.department || '-'}</strong></div>
                                <div><span>{t('myInformation.manager')}</span><strong>{employee.manager || '-'}</strong></div>
                                <div><span>{t('myInformation.employmentType')}</span><strong>{employee.employmentType || '-'}</strong></div>
                                <div><span>{t('myInformation.location')}</span><strong>{employee.location || '-'}</strong></div>
                                <div><span>{t('myInformation.joinedDate')}</span><strong>{employee.joinedDate || '-'}</strong></div>
                                <div><span>{t('myInformation.email')}</span><strong>{employee.email || '-'}</strong></div>
                                <div><span>{t('myInformation.phone')}</span><strong>{employee.phone || '-'}</strong></div>
                            </div>
                        ) : (
                            <EmptyState title={t('myInformation.noProfileTitle')} description={t('myInformation.noProfileDesc')} icon="fas fa-user-slash" />
                        )}
                        {employee && (
                            <Link className={cx('btnSecondary')} to={routes.userEdit.replace(':name', state.account?.id || employeeId || '')}>
                                {t('myInformation.edit')}
                            </Link>
                        )}
                    </div>
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('myLeave.title')}</h2>
                            <p>{t('myLeave.subtitle')}</p>
                        </div>
                    </div>
                    {canRequestLeave && <Link className={cx('btnSecondary')} to={routes.leaveCreate}>{t('myLeave.newRequest')}</Link>}
                    <div className={cx('infoGrid')}>
                        <div><span>{t('myLeave.total')}</span><strong>{annual.total ?? '-'}</strong></div>
                        <div><span>{t('myLeave.used')}</span><strong>{annual.used ?? '-'}</strong></div>
                        <div><span>{t('myLeave.pending')}</span><strong>{annual.pending ?? '-'}</strong></div>
                        <div><span>{t('myLeave.remaining')}</span><strong>{leaveRemaining}</strong></div>
                    </div>
                    {leaveRequests.length ? (
                        <ul className={cx('activityList')}>
                            {leaveRequests.map((item) => (
                                <li className={cx('activityItem')} key={item.id}>
                                    <span className={cx('activityIcon', 'tone-info')}><i className="fas fa-plane" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}>
                                        <strong>{item.type}</strong>
                                        <p>{item.start} → {item.end} ({t('myLeave.days', { days: item.days })})</p>
                                    </div>
                                    <StatusBadge status={item.status} />
                                </li>
                            ))}
                        }
                        </ul>
                    ) : (
                        <EmptyState title={t('myLeave.noRequestsTitle')} description={t('myLeave.noRequestsDesc')} icon="fas fa-plane-circle-exclamation" />
                    )}
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('mySalary.title')}</h2>
                            <p>{t('mySalary.subtitle')}</p>
                        </div>
                    </div>
                    {canViewSalary && <Link className={cx('btnSecondary')} to={routes.salary}>{t('mySalary.view')}</Link>}
                    <EmptyState
                        title={t('mySalary.emptyTitle')}
                        description={t('mySalary.emptyDesc')}
                        icon="fas fa-money-bill-wave"
                        action={canViewSalary ? <Link className={cx('btnPrimary')} to={routes.salary}>{t('mySalary.openSalary')}</Link> : null}
                    />
                </section>

                <section className={cx('section')}>
                    <div className={cx('sectionHeader')}>
                        <div>
                            <h2>{t('notificationsSection.title')}</h2>
                            <p>{t('notificationsSection.subtitle')}</p>
                        </div>
                    </div>
                    <Link className={cx('btnSecondary')} to={routes.notifications}>{t('notificationsSection.viewAll')}</Link>
                    {notifications.length ? (
                        <ul className={cx('activityList')}>
                            {notifications.map((item) => (
                                <li className={cx('activityItem')} key={item.id}>
                                    <span className={cx('activityIcon', 'tone-' + (item.tone || 'info'))}><i className={item.icon || 'fas fa-bell'} aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}>
                                        <strong>{item.title || item.type || t('notificationsSection.fallbackTitle')}</strong>
                                        <p>{item.message || item.detail || ''}</p>
                                        <time>{item.date || item.createdAt || ''}</time>
                                    </div>
                                    {item.unread && <span className={cx('notificationDot')} aria-label={t('notificationsSection.unread')} />}
                                </li>
                            ))}
                        }
                        </ul>
                    ) : (
                        <EmptyState title={t('notificationsSection.emptyTitle')} description={t('notificationsSection.emptyDesc')} icon="fas fa-bell-slash" />
                    )}
                </section>
            </div>
        </div>
    );
}