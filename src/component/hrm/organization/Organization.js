import { useCallback, useEffect, useState } from 'react';

import classNames from 'classnames/bind';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { Avatar, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, ProgressBar, SearchField, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

const orgTabs = [
    { id: 'departments', label: 'Departments', icon: 'fas fa-building' },
    { id: 'chart', label: 'Org chart', icon: 'fas fa-sitemap' },
];

export default function Organization() {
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
    const openDepartment = useCallback(async (name) => {
        setDetailName(name);
        setDetail(null);
        setDetailError('');
        setDetailLoading(true);
        try {
            setDetail(await hrmService.getDepartmentDetail(name));
        } catch (loadError) {
            setDetailError('Unable to load department details. Please try again.');
        } finally {
            setDetailLoading(false);
        }
    }, []);

    const closeDepartment = useCallback(() => {
        setDetailName(null);
        setDetail(null);
        setDetailError('');
    }, []);

    const loadOrganization = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [overview, tree] = await Promise.all([
                hrmService.getOrganizationOverview(),
                hrmService.getOrganizationChart(),
            ]);
            setData(overview);
            setChart(tree);
        } catch (loadError) {
            setError('Unable to load organization workspace. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        loadOrganization();
    }, [loadOrganization, redirectLogin, state.isAuthenticated]);

    const query = search.trim().toLowerCase();
    const departments = data.departments.filter((department) => !query || `${department.name} ${department.manager}`.toLowerCase().includes(query));

    return <div className={cx('hrmPage')}>
        <PageHeader eyebrow="Organization" title="Organization workspace" description="Understand reporting lines, department ownership and workforce distribution at a glance." actions={<button type="button" className={cx('btnSecondary')} onClick={loadOrganization}><i className="fas fa-rotate" aria-hidden="true" />Refresh</button>} />
        <div className={cx('metricGrid')}>
            <MetricCard label="Departments" value={data.departments.length} detail="Active organizational units" icon="fas fa-building" tone="info" />
            <MetricCard label="Employees" value={data.total} detail="Across the organization" icon="fas fa-users" />
            <MetricCard label="Locations" value={data.locations.length} detail="Work locations" icon="fas fa-location-dot" tone="warning" />
            <MetricCard label="Reporting lines" value={data.departments.filter((department) => department.managerId).length} detail="Departments with a manager" icon="fas fa-sitemap" tone="success" />
        </div>
        <section className={cx('section')}>
            <div className={cx('sectionHeader')}>
                <div><h2>Organization structure</h2><p>Switch between department cards and the full reporting hierarchy.</p></div>
                <div className={cx('toolbarActions')}>
                    <SearchField value={search} onChange={setSearch} placeholder="Search departments..." />
                    <Tabs items={orgTabs} activeTab={tab} onChange={setTab} label="Organization view" />
                </div>
            </div>

            {loading ? <LoadingState rows={5} /> : error ? <ErrorState title="Unable to load organization" description={error} onRetry={loadOrganization} /> : tab === 'chart' ? (
                chart?.root ? <OrgChart node={chart.root} /> : <EmptyState title="No hierarchy available" description="Reporting lines will appear here once managers are assigned." icon="fas fa-sitemap" />
            ) : departments.length === 0 ? (
                <EmptyState title="No departments found" description="Try a different search term." icon="fas fa-building" action={<button type="button" className={cx('btnSecondary')} onClick={() => setSearch('')}>Clear search</button>} />
            ) : (
                <div className={cx('departmentGrid')}>
                    {departments.map((department) => (
                        <article className={cx('departmentCard')} key={department.name}>
                            <div className={cx('departmentHeader')}>
                                <span className={cx('departmentIcon')}><i className="fas fa-building" aria-hidden="true" /></span>
                                <span className={cx('statusBadge', 'status-success')}>Active</span>
                            </div>
                            <h3>{department.name}</h3>
                            <p><i className="fas fa-user-tie" aria-hidden="true" /> {department.manager}</p>
                            {department.managerPosition && <span className={cx('formHint')}>{department.managerPosition}</span>}
                            <div className={cx('departmentStats')}>
                                <span><strong>{department.headcount}</strong> team members</span>
                                <span><strong>{department.locations.length}</strong> locations</span>
                            </div>
                            <div className={cx('locationList')}>
                                {department.locations.map((location) => <span key={location}><i className="fas fa-map-marker-alt" aria-hidden="true" /> {location}</span>)}
                            </div>
                            {department.members?.length > 0 && (
                                <div className={cx('memberStack')}>
                                    {department.members.slice(0, 4).map((member) => <Avatar key={member.id} initials={member.initials} name={member.name} size="sm" tone="info" />)}
                                    {department.members.length > 4 && <span className={cx('moreMembers')}>+{department.members.length - 4}</span>}
                                </div>
                            )}
                            <button type="button" className={cx('btnSecondary', 'cardFooterAction')} onClick={() => openDepartment(department.name)}>
                                <i className="fas fa-arrow-right" aria-hidden="true" />View department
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
    </div>;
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
                    {node.reports.map((child) => <li key={child.id}><OrgChart node={child} /></li>)}
                </ul>
            )}
        </div>
    );
}

/**
 * Department detail: leadership, roster composition and today’s workforce
 * context, all resolved from a single service call.
 */
function DepartmentDetailModal({ open, name, detail, loading, error, onRetry, onClose }) {
    return (
        <Modal open={open} size="lg" title={name} description="Department profile, roster and workforce context" onClose={onClose}>
            {loading ? <LoadingState rows={5} /> : error ? (
                <ErrorState title="Unable to load department" description={error} onRetry={onRetry} />
            ) : !detail ? (
                <EmptyState title="Department not found" description="This department no longer has any employees assigned." icon="fas fa-building" />
            ) : (
                <>
                    <div className={cx('metricGrid', 'metricGridCompact')}>
                        <MetricCard label="Headcount" value={detail.headcount} detail="Team members" icon="fas fa-users" />
                        <MetricCard label="Avg tenure" value={`${detail.averageTenureYears} yrs`} detail="Across the team" icon="fas fa-hourglass-half" tone="info" />
                        <MetricCard label="Leave pending" value={detail.leavePending} detail="Awaiting approval" icon="fas fa-plane-circle-exclamation" tone="warning" />
                        <MetricCard label="Locations" value={detail.locations.length} detail={detail.locations.join(', ') || '—'} icon="fas fa-location-dot" tone="success" />
                    </div>

                    <h3 className={cx('infoSectionTitle')}>Department lead</h3>
                    {detail.manager ? (
                        <div className={cx('leadCard')}>
                            <Avatar initials={detail.manager.initials} name={detail.manager.name} tone="primary" />
                            <div className={cx('leadCardText')}>
                                <strong>{detail.manager.name}</strong>
                                <span>{detail.manager.position}</span>
                                <small>{detail.manager.email} &middot; {detail.manager.phone}</small>
                                <small>Joined {detail.manager.joiningDate}</small>
                            </div>
                            <StatusBadge status={detail.manager.status} />
                        </div>
                    ) : <p className={cx('formHint')}>No department lead has been assigned yet.</p>}

                    <h3 className={cx('infoSectionTitle')}>Today&apos;s attendance</h3>
                    <div className={cx('statusSplit')}>
                        {[
                            ['Present', detail.attendanceToday.present, 'status-success'],
                            ['Late', detail.attendanceToday.late, 'status-warning'],
                            ['Remote', detail.attendanceToday.remote, 'status-info'],
                            ['On leave', detail.attendanceToday.onLeave, 'status-neutral'],
                            ['Absent', detail.attendanceToday.absent, 'status-danger'],
                        ].map(([label, value, tone]) => (
                            <div className={cx('statusSplitItem', tone)} key={label}>
                                <span>{label}</span>
                                <strong>{value}</strong>
                            </div>
                        ))}
                    </div>

                    <h3 className={cx('infoSectionTitle')}>Roster composition</h3>
                    <div className={cx('distributionList')}>
                        {detail.positions.map((entry) => (
                            <div className={cx('distributionRow')} key={entry.label}>
                                <span className={cx('distributionLabel')}>{entry.label}</span>
                                <ProgressBar value={Math.round((entry.value / detail.headcount) * 100)} label={`${entry.value}`} />
                            </div>
                        ))}
                    </div>
                    <div className={cx('chipRow')}>
                        {detail.employmentTypes.map((entry) => <span className={cx('statusBadge', 'status-info')} key={entry.label}>{entry.label}: {entry.value}</span>)}
                        {detail.statuses.map((entry) => <StatusBadge key={entry.label} status={entry.label}>{`${entry.label}: ${entry.value}`}</StatusBadge>)}
                    </div>

                    <h3 className={cx('infoSectionTitle')}>Team members ({detail.members.length})</h3>
                    <div className={cx('rosterList')}>
                        {detail.members.map((member) => (
                            <div className={cx('rosterRow')} key={member.id}>
                                <Avatar initials={member.initials} name={member.name} size="sm" tone="info" />
                                <div className={cx('rosterText')}>
                                    <strong>{member.name}</strong>
                                    <span>{member.position} &middot; {member.id}</span>
                                </div>
                                <span className={cx('rosterMeta')}>{member.location}</span>
                                <StatusBadge status={member.status} />
                            </div>
                        ))}
                    </div>
                </>
            )}
        </Modal>
    );
}

