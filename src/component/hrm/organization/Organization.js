import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { Avatar, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, ProgressBar, SearchField, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import routes from '../../../config/routes';

const cx = classNames.bind(styles);

export default function Organization() {
    const { t } = useTranslation(['organization', 'translation']);
    const { state, redirectLogin } = useAuth();
    const [data, setData] = useState({ departments: [], total: 0, locations: [] });
    const [chart, setChart] = useState(null);
    const [search, setSearch] = useState('');
    const [tab, setTab] = useState('departments');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [detailName, setDetailName] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');

    /** Opens the department detail drawer-style modal and loads it from the service. */
    const openDepartment = useCallback(
        async (name) => {
            setDetailName(name);
            setDetail(null);
            setDetailError('');
            setDetailLoading(true);
            try {
                setDetail(await hrmService.getDepartmentDetail(name));
            } catch (loadError) {
                setDetailError(loadError?.status === 404 ? t('errors.detailNotFound') : t('errors.detailLoad'));
            } finally {
                setDetailLoading(false);
            }
        },
        [t],
    );

    const closeDepartment = useCallback(() => {
        setDetailName(null);
        setDetail(null);
        setDetailError('');
    }, []);

    const loadOrganization = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [overview, tree] = await Promise.all([hrmService.getOrganizationOverview(), hrmService.getOrganizationChart()]);
            setData(overview);
            setChart(tree);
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
        loadOrganization();
    }, [loadOrganization, redirectLogin, state.isAuthenticated]);

    const query = search.trim().toLowerCase();
    const departments = data.departments.filter((department) => !query || `${department.name} ${department.manager}`.toLowerCase().includes(query));

    const orgTabs = [
        { id: 'departments', label: t('tabs.departments'), icon: 'fas fa-building' },
        { id: 'chart', label: t('tabs.chart'), icon: 'fas fa-sitemap' },
    ];

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                actions={
                    <>
                        <Link className={cx('btnSecondary')} to={routes.officeStructures}>
                            <i className="fas fa-diagram-project" aria-hidden="true" />
                            {t('actions.manageDepartments')}
                        </Link>
                        <button type="button" className={cx('btnSecondary')} onClick={loadOrganization}>
                            <i className="fas fa-rotate" aria-hidden="true" />
                            {t('actions.refresh')}
                        </button>
                    </>
                }
            />
            <div className={cx('metricGrid')}>
                <MetricCard
                    label={t('metrics.departments')}
                    value={data.departments.length}
                    detail={t('metrics.departmentsDetail')}
                    icon="fas fa-building"
                    tone="info"
                />
                <MetricCard label={t('metrics.employees')} value={data.total} detail={t('metrics.employeesDetail')} icon="fas fa-users" />
                <MetricCard
                    label={t('metrics.locations')}
                    value={data.locations.length}
                    detail={t('metrics.locationsDetail')}
                    icon="fas fa-location-dot"
                    tone="warning"
                />
                <MetricCard
                    label={t('metrics.reportingLines')}
                    value={data.departments.filter((department) => department.managerId).length}
                    detail={t('metrics.reportingLinesDetail')}
                    icon="fas fa-sitemap"
                    tone="success"
                />
            </div>
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('structure.title')}</h2>
                        <p>{t('structure.subtitle')}</p>
                    </div>
                    <div className={cx('toolbarActions')}>
                        <SearchField value={search} onChange={setSearch} placeholder={t('structure.searchPlaceholder')} />
                        <Tabs items={orgTabs} activeTab={tab} onChange={setTab} label={t('structure.viewLabel')} />
                    </div>
                </div>

                {loading ? (
                    <LoadingState rows={5} />
                ) : error ? (
                    <ErrorState title={t('errors.loadTitle')} description={error} onRetry={loadOrganization} />
                ) : tab === 'chart' ? (
                    chart?.root ? (
                        <OrgChart node={chart.root} />
                    ) : (
                        <EmptyState title={t('empty.hierarchy.title')} description={t('empty.hierarchy.description')} icon="fas fa-sitemap" />
                    )
                ) : departments.length === 0 ? (
                    <EmptyState
                        title={t('empty.departments.title')}
                        description={t('empty.departments.description')}
                        icon="fas fa-building"
                        action={
                            <button type="button" className={cx('btnSecondary')} onClick={() => setSearch('')}>
                                {t('empty.departments.clearSearch')}
                            </button>
                        }
                    />
                ) : (
                    <div className={cx('departmentGrid')}>
                        {departments.map((department) => (
                            <article className={cx('departmentCard')} key={department.name}>
                                <div className={cx('departmentHeader')}>
                                    <span className={cx('departmentIcon')}>
                                        <i className="fas fa-building" aria-hidden="true" />
                                    </span>
                                    <span className={cx('statusBadge', 'status-success')}>{t('card.active')}</span>
                                </div>
                                <h3>{department.name}</h3>
                                <p>
                                    <i className="fas fa-user-tie" aria-hidden="true" /> {department.manager}
                                </p>
                                {department.managerPosition && <span className={cx('formHint')}>{department.managerPosition}</span>}
                                <div className={cx('departmentStats')}>
                                    <span>
                                        <strong>{department.headcount}</strong> {t('card.teamMembers')}
                                    </span>
                                    <span>
                                        <strong>{department.locations.length}</strong> {t('card.locations')}
                                    </span>
                                </div>
                                <div className={cx('locationList')}>
                                    {department.locations.map((location) => (
                                        <span key={location}>
                                            <i className="fas fa-map-marker-alt" aria-hidden="true" /> {location}
                                        </span>
                                    ))}
                                </div>
                                {department.members?.length > 0 && (
                                    <div className={cx('memberStack')}>
                                        {department.members.slice(0, 4).map((member) => (
                                            <Avatar key={member.id} initials={member.initials} name={member.name} image={member.image} size="sm" tone="info" />
                                        ))}
                                        {department.members.length > 4 && <span className={cx('moreMembers')}>+{department.members.length - 4}</span>}
                                    </div>
                                )}
                                <button type="button" className={cx('btnSecondary', 'cardFooterAction')} onClick={() => openDepartment(department.name)}>
                                    <i className="fas fa-arrow-right" aria-hidden="true" />
                                    {t('card.view')}
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <DepartmentDetailModal
                open={Boolean(detailName)}
                name={detailName}
                detail={detail}
                loading={detailLoading}
                error={detailError}
                onRetry={() => openDepartment(detailName)}
                onClose={closeDepartment}
            />
        </div>
    );
}

/** Recursive org tree node. Collapses into a vertical list on small screens. */
function OrgChart({ node }) {
    if (!node) return null;
    const hasReports = node.reports && node.reports.length > 0;
    return (
        <div className={cx('orgNodeWrap')}>
            <article className={cx('orgNode')}>
                <Avatar initials={node.initials} name={node.name} tone="primary" />
                <div className={cx('orgNodeText')}>
                    <strong>{node.name}</strong>
                    <span>{node.position}</span>
                    <small>{node.department}</small>
                </div>
            </article>
            {hasReports && (
                <ul className={cx('orgChildren')}>
                    {node.reports.map((child) => (
                        <li key={child.id}>
                            <OrgChart node={child} />
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/**
 * Department detail: leadership, roster composition and today's workforce
 * context, all resolved from a single service call.
 */
function DepartmentDetailModal({ open, name, detail, loading, error, onRetry, onClose }) {
    const { t } = useTranslation(['organization', 'translation']);
    return (
        <Modal open={open} size="lg" title={name} description={t('detail.description')} onClose={onClose}>
            {loading ? (
                <LoadingState rows={5} />
            ) : error ? (
                <ErrorState title={t('errors.detailLoadTitle')} description={error} onRetry={onRetry} />
            ) : !detail ? (
                <EmptyState title={t('empty.detail.title')} description={t('empty.detail.description')} icon="fas fa-building" />
            ) : (
                <div className={cx('departmentDetailBody')}>
                    <div className={cx('metricGrid', 'metricGridCompact')}>
                        <MetricCard label={t('detail.headcount')} value={detail.headcount} detail={t('detail.headcountDetail')} icon="fas fa-users" />
                        <MetricCard
                            label={t('detail.tenure')}
                            value={t('detail.tenureValue', { years: detail.averageTenureYears })}
                            detail={t('detail.tenureDetail')}
                            icon="fas fa-hourglass-half"
                            tone="info"
                        />
                        <MetricCard
                            label={t('detail.leavePending')}
                            value={detail.leavePending}
                            detail={t('detail.leavePendingDetail')}
                            icon="fas fa-plane-circle-exclamation"
                            tone="warning"
                        />
                        <MetricCard
                            label={t('detail.locations')}
                            value={detail.locations.length}
                            detail={detail.locations.join(', ') || '—'}
                            icon="fas fa-location-dot"
                            tone="success"
                        />
                    </div>

                    <h3 className={cx('infoSectionTitle')}>{t('detail.leadTitle')}</h3>
                    {detail.manager ? (
                        <div className={cx('leadCard')}>
                            <Avatar initials={detail.manager.initials} name={detail.manager.name} image={detail.manager.image} tone="primary" />
                            <div className={cx('leadCardText')}>
                                <strong>{detail.manager.name}</strong>
                                <span>{detail.manager.position}</span>
                                <small>
                                    {detail.manager.email} &middot; {detail.manager.phone}
                                </small>
                                <small>{t('detail.joined', { date: detail.manager.joiningDate })}</small>
                            </div>
                            <StatusBadge status={detail.manager.status} />
                        </div>
                    ) : (
                        <p className={cx('formHint')}>{t('detail.noLead')}</p>
                    )}

                    <h3 className={cx('infoSectionTitle')}>{t('detail.attendanceTitle')}</h3>
                    <div className={cx('statusSplit')}>
                        {[
                            [t('detail.attendance.present'), detail.attendanceToday.present, 'status-success'],
                            [t('detail.attendance.late'), detail.attendanceToday.late, 'status-warning'],
                            [t('detail.attendance.remote'), detail.attendanceToday.remote, 'status-info'],
                            [t('detail.attendance.onLeave'), detail.attendanceToday.onLeave, 'status-neutral'],
                            [t('detail.attendance.absent'), detail.attendanceToday.absent, 'status-danger'],
                        ].map(([label, value, tone]) => (
                            <div className={cx('statusSplitItem', tone)} key={label}>
                                <span>{label}</span>
                                <strong>{value}</strong>
                            </div>
                        ))}
                    </div>

                    <h3 className={cx('infoSectionTitle')}>{t('detail.rosterTitle')}</h3>
                    <div className={cx('distributionList')}>
                        {detail.positions.map((entry) => (
                            <div className={cx('distributionRow')} key={entry.label}>
                                <span className={cx('distributionLabel')}>{entry.label}</span>
                                <ProgressBar value={Math.round((entry.value / detail.headcount) * 100)} label={`${entry.value}`} />
                            </div>
                        ))}
                    </div>
                    <div className={cx('chipRow')}>
                        {detail.employmentTypes.map((entry) => (
                            <span className={cx('statusBadge', 'status-info')} key={entry.label}>
                                {entry.label}: {entry.value}
                            </span>
                        ))}
                        {detail.statuses.map((entry) => (
                            <StatusBadge key={entry.label} status={entry.label}>{`${entry.label}: ${entry.value}`}</StatusBadge>
                        ))}
                    </div>

                    <h3 className={cx('infoSectionTitle')}>{t('detail.membersTitle', { count: detail.members.length })}</h3>
                    <div className={cx('rosterList')}>
                        {detail.members.map((member) => (
                            <div className={cx('rosterRow')} key={member.id}>
                                <Avatar initials={member.initials} name={member.name} image={member.image} size="sm" tone="info" />
                                <div className={cx('rosterText')}>
                                    <strong>{member.name}</strong>
                                    <span>
                                        {member.position} &middot; {member.id}
                                    </span>
                                </div>
                                <span className={cx('rosterMeta')}>{member.location}</span>
                                <StatusBadge status={member.status} />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </Modal>
    );
}
