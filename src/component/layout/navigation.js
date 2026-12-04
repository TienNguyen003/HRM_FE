/**
 * ============================================================================
 * APPLICATION NAVIGATION MODEL
 * ----------------------------------------------------------------------------
 * Single source of truth for the sidebar, the quick-search palette and the
 * breadcrumb trail. This previously lived inline inside `header.js` as a flat
 * 15-item array, which is why the sidebar had no hierarchy.
 *
 * `permission` drives visibility: an item is shown only when the signed-in
 * account holds at least one of the listed codes. Dashboard is the sole public
 * destination; every other item is gated, so an account with no permissions
 * sees only Dashboard plus its own account menu.
 * ============================================================================
 */
import routesConfig from '../../config/routes';
import { hasAnyPermission } from '../../untils/permissions';

/** Shorthand builder that keeps the breadcrumb table below readable. */
const b = (label, href) => ({ label, href });

/**
 * Permission codes required by each navigation module.
 *
 * Both generations of codes are listed on purpose: the ingredient/legacy codes
 * (`USER_VIEW`, `ATTD_VIEW`, `REQ_VIEW`, ...) are what the current backend
 * actually grants, while the HRM codes (`EMP_VIEW`, `ATT_VIEW`, `LEAVE_VIEW`,
 * ...) come from the API contract. Matching is "any of", so a role built with
 * either naming scheme still reaches the right screens.
 *
 * `PERM_VIEW` is included on Reports, Notifications, Recruitment and
 * Performance because the current backend has no dedicated code for those
 * modules — an account that can read access roles is an administrator and
 * must not lose them after this gating is applied.
 */
/**
 * Canonical domain-action codes, matching BE `PermissionCatalog`. Legacy names
 * are listed too so an older role still reaches the same screen (the FE helper
 * canonicalises both). No role name is hardcoded here.
 */
const PERMISSIONS = {
    reports: ['REPORT_VIEW'],
    people: ['EMP_VIEW'],
    bank: ['EMP_VIEW'],
    contracts: ['EMP_VIEW'],
    attendance: ['ATT_VIEW', 'ATT_CHECKIN'],
    workingHours: ['ORG_MANAGE', 'SETTINGS_MANAGE'],
    leave: ['LEAVE_VIEW', 'LEAVE_CREATE', 'LEAVE_APPROVE'],
    holidays: ['LEAVE_POLICY_VIEW'],
    recruitment: ['REC_VIEW', 'REC_ADD', 'REC_EDIT', 'REC_DELETE', 'CV_VIEW', 'CV_EDIT', 'CV_SCORE'],
    performance: ['PERF_VIEW', 'PERF_EDIT'],
    payroll: ['PAYROLL_VIEW', 'PAYSLIP_VIEW'],
    advances: ['ADV_VIEW', 'ADV_MANAGE'],
    organization: ['ORG_VIEW'],
    offices: ['ORG_VIEW'],
    // HRM notifications/announcements/events/birthdays and dashboard stats need
    // SELF_VIEW (admin has ALL, which satisfies every gate).
    notifications: ['SELF_VIEW'],
    roles: ['PERM_VIEW', 'PERM_ADD'],
    tasks: ['TASK_VIEW', 'TASK_MANAGE'],
    documents: ['FILE_MANAGE', 'EMP_VIEW', 'SELF_VIEW'],
    onboarding: ['ONBOARDING_VIEW', 'ONBOARDING_MANAGE'],
    overtime: ['OT_VIEW', 'OT_CREATE'],
    hrRequests: ['HR_REQUEST_VIEW', 'HR_REQUEST_CREATE'],
};

/** Breadcrumb trail keyed by route path. */
export const BREADCRUMBS = {
    [routesConfig.home]: [{ label: 'Dashboard' }],
    [routesConfig.dashboard]: [{ label: 'Dashboard' }],
    [routesConfig.reports]: [{ label: 'Reports & analytics' }],
    [routesConfig.reportsPayroll]: [{ label: 'Reports & analytics' }, { label: 'Payroll' }],
    [routesConfig.reportsAttendance]: [{ label: 'Reports & analytics' }, { label: 'Attendance' }],
    [routesConfig.reportsLeave]: [{ label: 'Reports & analytics' }, { label: 'Leave' }],
    [routesConfig.tasks]: [{ label: 'Tasks' }],
    [routesConfig.documents]: [{ label: 'Documents' }],
    [routesConfig.attendance]: [b('Time', routesConfig.attendance), { label: 'Attendance' }],
    [routesConfig.leaveManagement]: [b('Time', routesConfig.leaveManagement), { label: 'Leave management' }],
    [routesConfig.organization]: [b('Organization', routesConfig.organization), { label: 'Overview' }],
    [routesConfig.recruitment]: [{ label: 'Recruitment' }],
    [routesConfig.recruitmentPositions]: [b('Recruitment', routesConfig.recruitment), { label: 'Positions' }],
    [routesConfig.recruitmentCandidates]: [b('Recruitment', routesConfig.recruitment), { label: 'Candidates' }],
    [routesConfig.recruitmentInterviews]: [b('Recruitment', routesConfig.recruitment), { label: 'Interviews' }],
    [routesConfig.performance]: [{ label: 'Performance' }],
    [routesConfig.notifications]: [{ label: 'Notifications' }],

    [routesConfig.userDirectory]: [b('People', routesConfig.userDirectory), { label: 'Employee directory' }],
    [routesConfig.employeeProfile]: [b('People', routesConfig.userDirectory), b('Employee directory', routesConfig.userDirectory), { label: 'Profile' }],
    // Legacy `/users*` URLs render the Employee directory; point breadcrumbs
    // at the directory so the removed "Employees" nav group is gone everywhere.
    [routesConfig.user]: [b('People', routesConfig.userDirectory), { label: 'Employee directory' }],
    [routesConfig.userCreate]: [b('People', routesConfig.userDirectory), { label: 'Employee directory' }],
    [routesConfig.userEdit]: [b('People', routesConfig.userDirectory), { label: 'Edit employee' }],
    [routesConfig.userRsPass]: [b('People', routesConfig.userDirectory), { label: 'Employee directory' }],
    [routesConfig.userBank]: [b('People', routesConfig.userBank), { label: 'Bank accounts' }],
    [routesConfig.userContracts]: [b('People', routesConfig.userContracts), { label: 'Contracts' }],
    [routesConfig.userChangePass]: [{ label: 'Change password' }],
    [routesConfig.role]: [b('System', routesConfig.role), { label: 'Access roles' }],

    [routesConfig.salary]: [b('Payroll', routesConfig.salary), { label: 'Fixed salary' }],
    [routesConfig.salaryCreate]: [b('Payroll', routesConfig.salary), { label: 'Add fixed salary' }],
    [routesConfig.salaryEdit]: [b('Payroll', routesConfig.salary), { label: 'Edit fixed salary' }],
    [routesConfig.salaryDynamic]: [b('Payroll', routesConfig.salary), { label: 'Monthly salary' }],
    [routesConfig.salaryDynamiCreate]: [b('Payroll', routesConfig.salary), { label: 'Add monthly salary' }],
    [routesConfig.salaryDynamiEdit]: [b('Payroll', routesConfig.salary), { label: 'Edit monthly salary' }],
    [routesConfig.salaryTable]: [b('Payroll', routesConfig.salary), { label: 'Salary tables' }],
    [routesConfig.salaryTableCreate]: [b('Payroll', routesConfig.salaryTable), { label: 'Add salary table' }],
    [routesConfig.salaryTableDetail]: [b('Payroll', routesConfig.salaryTable), { label: 'Salary table detail' }],
    [routesConfig.salaryCategories]: [b('Payroll', routesConfig.salary), { label: 'Salary categories' }],
    [routesConfig.salaryCategoriesCreate]: [b('Payroll', routesConfig.salaryCategories), { label: 'Add category' }],
    [routesConfig.salaryCategoriesEdit]: [b('Payroll', routesConfig.salaryCategories), { label: 'Edit category' }],
    [routesConfig.salaryFormulas]: [b('Payroll', routesConfig.salary), { label: 'Salary formulas' }],
    [routesConfig.salaryFormulasCreate]: [b('Payroll', routesConfig.salaryFormulas), { label: 'Add formula' }],
    [routesConfig.salaryFormulasEdit]: [b('Payroll', routesConfig.salaryFormulas), { label: 'Edit formula' }],

    [routesConfig.advances]: [b('Payroll', routesConfig.advances), { label: 'Salary advances' }],
    [routesConfig.advanceApprovals]: [b('Payroll', routesConfig.advances), { label: 'Salary advances' }],

    [routesConfig.checks]: [b('Time', routesConfig.attendance), { label: 'Bản ghi chấm công' }],
    [routesConfig.checkCalendar]: [b('Time', routesConfig.attendance), { label: 'Time table' }],

    // Legacy `/day_off_letters/*` URLs now render the unified Leave management
    // screen; keep readable breadcrumbs for old deep links / dashboard links.
    [routesConfig.leave]: [b('Time', routesConfig.leaveManagement), { label: 'Requests' }],
    [routesConfig.leaveCreate]: [b('Time', routesConfig.leaveManagement), { label: 'New request' }],
    [routesConfig.leaveEdit]: [b('Time', routesConfig.leaveManagement), { label: 'Requests' }],
    [routesConfig.leaveApprovals]: [b('Time', routesConfig.leaveManagement), { label: 'Approvals' }],
    [routesConfig.leaveApprovalsEdit]: [b('Time', routesConfig.leaveManagement), { label: 'Approvals' }],
    [routesConfig.leaveHs]: [b('Time', routesConfig.leaveManagement), { label: 'History' }],

    [routesConfig.holidays]: [b('Time', routesConfig.holidays), { label: 'Holiday calendar' }],
    [routesConfig.holidayDayOff]: [b('Time', routesConfig.holidays), { label: 'Leave categories' }],

    [routesConfig.offices]: [b('Organization', routesConfig.offices), { label: 'Offices' }],
    [routesConfig.officesCreate]: [b('Organization', routesConfig.offices), { label: 'Add office' }],
    [routesConfig.officesEdit]: [b('Organization', routesConfig.offices), { label: 'Edit office' }],
    [routesConfig.officeStructures]: [b('Organization', routesConfig.officeStructures), { label: 'Department management' }],
    [routesConfig.officeStructuresCreate]: [b('Organization', routesConfig.officeStructures), { label: 'Add department' }],
    [routesConfig.officeStructuresEdit]: [b('Organization', routesConfig.officeStructures), { label: 'Edit department' }],
    [routesConfig.officeSetup]: [b('Time', routesConfig.officeSetup), { label: 'Working hours' }],

    [routesConfig.checkcv]: [b('Recruitment', routesConfig.recruitment), { label: 'CV screening' }],
    [routesConfig.listcv]: [b('Recruitment', routesConfig.recruitment), { label: 'Screening records' }],
    [routesConfig.candidateScoring]: [b('Recruitment', routesConfig.recruitment), { label: 'Candidate scoring' }],
};


/**
 * Ordered sidebar sections. Each `item` may expose `children` for a nested
 * list; visibility of both the item and each child is resolved by the sidebar
 * with `hasAnyPermission` (see ../../untils/permissions).
 */
export const NAVIGATION_GROUPS = [
    {
        id: 'overview',
        label: 'Overview',
        items: [
            // Dashboard is the only public destination: an account with no
            // granted permissions still lands here after login.
            { href: routesConfig.dashboard, label: 'Dashboard', icon: 'fas fa-gauge-high' },
            { href: routesConfig.myTasks, label: 'My tasks', icon: 'fas fa-list-check' },
            { href: routesConfig.tasks, label: 'Tasks', icon: 'fas fa-clipboard-list', permission: PERMISSIONS.tasks },
            { href: routesConfig.reports, label: 'Reports & analytics', icon: 'fas fa-chart-column', permission: PERMISSIONS.reports },
            { href: routesConfig.documents, label: 'Documents', icon: 'fas fa-folder-open', permission: PERMISSIONS.documents },
        ],
    },
    {
        id: 'people',
        label: 'People',
        items: [
            { href: routesConfig.userDirectory, label: 'Employee directory', icon: 'fas fa-address-book', permission: PERMISSIONS.people },
            { href: routesConfig.userBank, label: 'Bank accounts', icon: 'fas fa-building-columns', permission: PERMISSIONS.bank },
            { href: routesConfig.userContracts, label: 'Contracts', icon: 'fas fa-file-contract', permission: PERMISSIONS.contracts },
        ],
    },
    {
        id: 'time',
        label: 'Time',
        items: [
            // "Attendance" and "Check in" both translated to "Chấm công", so the
            // sidebar keeps one entry; record management is linked from the page.
            { href: routesConfig.attendance, label: 'Attendance', icon: 'fas fa-clock', permission: PERMISSIONS.attendance },
            { href: routesConfig.officeSetup, label: 'Working hours', icon: 'fas fa-business-time', permission: PERMISSIONS.workingHours },
            { href: routesConfig.leaveManagement, label: 'Leave management', icon: 'fas fa-plane-departure', permission: PERMISSIONS.leave },
            {
                href: routesConfig.holidays,
                label: 'Holidays',
                icon: 'fas fa-umbrella-beach',
                permission: PERMISSIONS.holidays,
                children: [
                    { href: routesConfig.holidays, label: 'Holiday calendar', role: 'HOLI_VIEW' },
                    { href: routesConfig.holidayDayOff, label: 'Leave categories', role: 'LEAV_VIEW' },
                ],
            },
        ],
    },

    {
        id: 'recruitment',
        label: 'Recruitment',
        items: [
            {
                href: routesConfig.recruitment,
                label: 'Recruitment',
                icon: 'fas fa-briefcase',
                permission: PERMISSIONS.recruitment,
                children: [
                    { href: routesConfig.recruitment, label: 'Overview' },
                    { href: routesConfig.recruitmentPositions, label: 'Positions' },
                    { href: routesConfig.recruitmentCandidates, label: 'Candidates' },
                    { href: routesConfig.recruitmentInterviews, label: 'Interviews' },
                ],
            },
            { href: routesConfig.performance, label: 'Performance', icon: 'fas fa-chart-line', permission: PERMISSIONS.performance },
            {
                href: routesConfig.checkcv,
                label: 'CV screening',
                icon: 'fas fa-file-circle-check',
                permission: PERMISSIONS.recruitment,
                children: [
                    { href: routesConfig.listcv, label: 'Screening records' },
                    { href: routesConfig.checkcv, label: 'Filter CV' },
                ],
            },
        ],
    },
    {
        id: 'payroll',
        label: 'Payroll',
        items: [
            // All five salary workspaces are tabs inside the single Payroll
            // screen, so the sidebar keeps one entry instead of duplicating them.
            {
                href: routesConfig.salary,
                label: 'Payroll',
                icon: 'fas fa-money-bill-transfer',
                permission: PERMISSIONS.payroll,
            },
            // Create / edit / approval forms live as tabs + modals inside the
            // unified advances screen, so the sidebar keeps a single entry.
            {
                href: routesConfig.advances,
                label: 'Salary advances',
                icon: 'fas fa-hand-holding-dollar',
                permission: PERMISSIONS.advances,
            },
        ],
    },
    {
        // Just the two things that actually describe the company structure.
        // Department CRUD is reachable from the "Manage departments" button on
        // the Overview page, so it no longer competes with the overview here.
        id: 'organization',
        label: 'Organization',
        items: [
            { href: routesConfig.organization, label: 'Overview', icon: 'fas fa-sitemap', permission: PERMISSIONS.organization },
            { href: routesConfig.offices, label: 'Offices', icon: 'fas fa-building', permission: PERMISSIONS.offices },
        ],
    },
    {
        id: 'system',
        label: 'System',
        items: [
            { href: routesConfig.notifications, label: 'Notifications', icon: 'fas fa-bell', permission: PERMISSIONS.notifications },
            // The add/edit form is a modal on the list page, so the sidebar
            // keeps a single "Access roles" entry.
            {
                href: routesConfig.role,
                label: 'Access roles',
                icon: 'fas fa-user-shield',
                permission: PERMISSIONS.roles,
            },
        ],
    },
];

/** Flattened list of every navigable destination, used by quick search. */
export const NAVIGATION_ITEMS = NAVIGATION_GROUPS.flatMap((group) =>
    group.items.flatMap((item) => [
        { group: group.label, parentHref: item.href, parentPermission: item.permission, ...item },
        ...(item.children || []).map((child) => ({
            group: group.label,
            parentHref: item.href,
            parentPermission: item.permission,
            icon: item.icon,
            ...child,
        })),
    ]),
);

/**
 * Active-state rule. An item matches when the path equals it or sits under it,
 * but ANY longer matching item wins. With no salary sub-items in the sidebar,
 * `/salary/*` keeps the single "Payroll" entry highlighted across all its tabs.
 */
export const isItemActive = (href, currentPath) => {
    if (!href || !currentPath) return false;
    if (currentPath === href) return true;
    if (!currentPath.startsWith(`${href}/`)) return false;
    const hasLongerMatch = NAVIGATION_ITEMS.some(
        (other) =>
            other.href !== href &&
            other.href.length > href.length &&
            (currentPath === other.href || currentPath.startsWith(`${other.href}/`)),
    );
    return !hasLongerMatch;
};

/**
 * Legacy deep links that predate the current sidebar but still render a real
 * screen. They are guarded with the same permission sets as their modern
 * counterparts. `/users/edit/*` and `/users/change-pass` are deliberately
 * excluded — they back the account menu and must stay reachable to every
 * signed-in user, even one with no granted permissions.
 */
const LEGACY_ROUTE_GATES = [
    { prefix: '/checks', permission: PERMISSIONS.attendance },
    { prefix: '/day_off_letters', permission: PERMISSIONS.leave },
    { prefix: '/people', permission: PERMISSIONS.people },
    { prefix: '/cv/assess', permission: PERMISSIONS.recruitment },
    { prefix: '/tasks', permission: PERMISSIONS.tasks, exclude: ['/tasks/me'] },
    { prefix: '/documents', permission: PERMISSIONS.documents },
    { prefix: '/files', permission: PERMISSIONS.documents },
    { prefix: '/onboarding', permission: PERMISSIONS.onboarding },
    { prefix: '/overtime', permission: PERMISSIONS.overtime },
    { prefix: '/hr-requests', permission: PERMISSIONS.hrRequests },
    {
        prefix: '/users',
        permission: PERMISSIONS.people,
        exclude: ['/users/edit', '/users/change-pass'],
    },
];

/**
 * Sub-screen gates keyed by exact prefix. `/reports/payroll`, `/reports/attendance`
 * and `/reports/leave` each need their own permission; the overview needs
 * REPORT_VIEW. `/tasks/me` is intentionally absent — any authenticated user may
 * read their own tasks.
 */
const SUB_ROUTE_GATES = [
    { prefix: '/reports/payroll', permission: ['PAYROLL_VIEW'] },
    { prefix: '/reports/attendance', permission: ['ATT_VIEW'] },
    { prefix: '/reports/leave', permission: ['LEAVE_VIEW'] },
    { prefix: '/dashboard/stats', permission: ['REPORT_VIEW', 'SELF_VIEW'] },
];

/**
 * Permission gates for a pathname. Each entry is an array of codes of which
 * the user must hold at least one; all entries must be satisfied. Paths with
 * no matching gate (Dashboard, home, account pages, unknown URLs) stay public.
 */
export const resolveRoutePermissions = (pathname) => {
    if (!pathname) return [];
    // The most specific sub-screen gate wins and is combined with its parent.
    const sub = SUB_ROUTE_GATES.filter(
        (gate) => pathname === gate.prefix || pathname.startsWith(`${gate.prefix}/`),
    );
    if (sub.length) return sub.map((gate) => gate.permission);

    const matches = NAVIGATION_ITEMS.filter(
        (item) => item.href && (pathname === item.href || pathname.startsWith(`${item.href}/`)),
    );
    if (matches.length === 0) {
        const legacy = LEGACY_ROUTE_GATES.find(
            (gate) =>
                (pathname === gate.prefix || pathname.startsWith(`${gate.prefix}/`)) &&
                !gate.exclude?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)),
        );
        return legacy ? [legacy.permission] : [];
    }
    // Only the deepest matching href counts. Otherwise a sibling child whose
    // href is a prefix (e.g. `/holidays` vs `/holidays/day_off`) would add its
    // own role requirement to a page the sidebar already shows to the user.
    const longest = Math.max(...matches.map((item) => item.href.length));
    const groups = [];
    matches
        .filter((item) => item.href.length === longest)
        .forEach((item) => {
            if (item.permission) groups.push(item.permission);
            if (item.parentPermission) groups.push(item.parentPermission);
            if (item.role) groups.push([item.role]);
        });
    return groups;
};

/** True when the signed-in account may open `pathname` directly by URL. */
export const canAccessRoute = (pathname, permissions) =>
    resolveRoutePermissions(pathname).every((group) => hasAnyPermission(permissions, group));

/** Resolves the breadcrumb trail for a pathname, with a safe fallback. */
export const resolveBreadcrumbs = (pathname) => {
    if (BREADCRUMBS[pathname]) return BREADCRUMBS[pathname];
    // Dynamic segments (`:id`, `:name`) resolve through the closest static parent.
    const parent = Object.keys(BREADCRUMBS)
        .filter((key) => !key.includes(':') && key !== '/' && pathname.startsWith(key))
        .sort((a, b) => b.length - a.length)[0];
    if (parent) return [...BREADCRUMBS[parent], { label: 'Detail' }];
    return [{ label: 'Dashboard' }];
};

