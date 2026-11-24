/**
 * ============================================================================
 * APPLICATION NAVIGATION MODEL
 * ----------------------------------------------------------------------------
 * Single source of truth for the sidebar, the quick-search palette and the
 * breadcrumb trail. This previously lived inline inside `header.js` as a flat
 * 15-item array, which is why the sidebar had no hierarchy.
 *
 * `permission` keeps the EXISTING role-based visibility rules untouched:
 * empty / missing permission means visible to everyone, exactly as before.
 * ============================================================================
 */
import routesConfig from '../../config/routes';

/** Shorthand builder that keeps the breadcrumb table below readable. */
const b = (label, href) => ({ label, href });

/** Breadcrumb trail keyed by route path. */
export const BREADCRUMBS = {
    [routesConfig.home]: [{ label: 'Dashboard' }],
    [routesConfig.dashboard]: [{ label: 'Dashboard' }],
    [routesConfig.reports]: [{ label: 'Reports & analytics' }],
    [routesConfig.attendance]: [b('Time', routesConfig.attendance), { label: 'Attendance' }],
    [routesConfig.leaveManagement]: [b('Time', routesConfig.leaveManagement), { label: 'Leave management' }],
    [routesConfig.organization]: [b('People', routesConfig.organization), { label: 'Organization' }],
    [routesConfig.recruitment]: [{ label: 'Recruitment' }],
    [routesConfig.performance]: [{ label: 'Performance' }],
    [routesConfig.notifications]: [{ label: 'Notifications' }],

    [routesConfig.userDirectory]: [b('People', routesConfig.userDirectory), { label: 'Employee directory' }],
    [routesConfig.employeeProfile]: [b('People', routesConfig.userDirectory), b('Employee directory', routesConfig.userDirectory), { label: 'Profile' }],
    [routesConfig.user]: [b('People', routesConfig.user), { label: 'Employees' }],
    [routesConfig.userCreate]: [b('People', routesConfig.user), { label: 'Add employee' }],
    [routesConfig.userEdit]: [b('People', routesConfig.user), { label: 'Edit employee' }],
    [routesConfig.userRsPass]: [b('People', routesConfig.user), { label: 'Reset password' }],
    [routesConfig.userBank]: [b('People', routesConfig.user), { label: 'Bank accounts' }],
    [routesConfig.userBankCreate]: [b('People', routesConfig.userBank), { label: 'Add bank account' }],
    [routesConfig.userBankEdit]: [b('People', routesConfig.userBank), { label: 'Edit bank account' }],
    [routesConfig.userContracts]: [b('People', routesConfig.user), { label: 'Contracts' }],
    [routesConfig.userContractsCreate]: [b('People', routesConfig.userContracts), { label: 'Add contract' }],
    [routesConfig.userContractsEdit]: [b('People', routesConfig.userContracts), { label: 'Edit contract' }],
    [routesConfig.userChangePass]: [{ label: 'Change password' }],
    [routesConfig.role]: [b('System', routesConfig.role), { label: 'Access roles' }],
    [routesConfig.roleCreate]: [b('System', routesConfig.role), { label: 'Add role' }],
    [routesConfig.roleEdit]: [b('System', routesConfig.role), { label: 'Edit role' }],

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
    [routesConfig.advanceCreate]: [b('Payroll', routesConfig.advances), { label: 'Create request' }],
    [routesConfig.advanceEdit]: [b('Payroll', routesConfig.advances), { label: 'Edit request' }],
    [routesConfig.advanceApprovals]: [b('Payroll', routesConfig.advances), { label: 'Advance approvals' }],
    [routesConfig.advanceApprovalsEdit]: [b('Payroll', routesConfig.advances), { label: 'Approve request' }],

    [routesConfig.checks]: [b('Time', routesConfig.checks), { label: 'Check in' }],
    [routesConfig.checkCreate]: [b('Time', routesConfig.checks), { label: 'Record check-in' }],
    [routesConfig.checkEdit]: [b('Time', routesConfig.checks), { label: 'Edit check-in' }],
    [routesConfig.checkCalendar]: [b('Time', routesConfig.checks), { label: 'Time table' }],

    [routesConfig.leave]: [b('Time', routesConfig.leave), { label: 'Leave requests' }],
    [routesConfig.leaveCreate]: [b('Time', routesConfig.leave), { label: 'Create leave request' }],
    [routesConfig.leaveEdit]: [b('Time', routesConfig.leave), { label: 'Edit leave request' }],
    [routesConfig.leaveApprovals]: [b('Time', routesConfig.leave), { label: 'Leave approvals' }],
    [routesConfig.leaveApprovalsEdit]: [b('Time', routesConfig.leaveApprovals), { label: 'Review request' }],
    [routesConfig.leaveHs]: [b('Time', routesConfig.leave), { label: 'Leave history' }],

    [routesConfig.holidays]: [b('Time', routesConfig.holidays), { label: 'Holiday calendar' }],
    [routesConfig.holidaysCreate]: [b('Time', routesConfig.holidays), { label: 'Add holiday' }],
    [routesConfig.holidaysEdit]: [b('Time', routesConfig.holidays), { label: 'Edit holiday' }],
    [routesConfig.holidayDayOff]: [b('Time', routesConfig.holidays), { label: 'Leave categories' }],
    [routesConfig.holidayDayOffCreate]: [b('Time', routesConfig.holidayDayOff), { label: 'Add category' }],
    [routesConfig.holidayDayOffEdit]: [b('Time', routesConfig.holidayDayOff), { label: 'Edit category' }],

    [routesConfig.offices]: [b('System', routesConfig.offices), { label: 'Office information' }],
    [routesConfig.officesCreate]: [b('System', routesConfig.offices), { label: 'Add office' }],
    [routesConfig.officesEdit]: [b('System', routesConfig.offices), { label: 'Edit office' }],
    [routesConfig.officeStructures]: [b('System', routesConfig.offices), { label: 'Company structure' }],
    [routesConfig.officeStructuresCreate]: [b('System', routesConfig.officeStructures), { label: 'Add structure' }],
    [routesConfig.officeStructuresEdit]: [b('System', routesConfig.officeStructures), { label: 'Edit structure' }],
    [routesConfig.officeSetup]: [b('System', routesConfig.offices), { label: 'Company setup' }],

    [routesConfig.checkcv]: [b('Recruitment', routesConfig.recruitment), { label: 'CV screening' }],
    [routesConfig.listcv]: [b('Recruitment', routesConfig.recruitment), { label: 'Candidate list' }],
};


/**
 * Ordered sidebar sections. Each `item` may expose `children` for a nested
 * list; visibility of both the item and each child is resolved by the sidebar
 * using the untouched `checkRolePermission` / `checkRole` helpers.
 */
export const NAVIGATION_GROUPS = [
    {
        id: 'overview',
        label: 'Overview',
        items: [
            { href: routesConfig.dashboard, label: 'Dashboard', icon: 'fas fa-gauge-high' },
            { href: routesConfig.reports, label: 'Reports & analytics', icon: 'fas fa-chart-column' },
        ],
    },
    {
        id: 'people',
        label: 'People',
        items: [
            { href: routesConfig.userDirectory, label: 'Employee directory', icon: 'fas fa-address-book' },
            { href: routesConfig.organization, label: 'Organization', icon: 'fas fa-sitemap' },
            {
                href: routesConfig.user,
                label: 'Employees',
                icon: 'fas fa-users',
                permission: ['USER_ADD', 'USER_VIEW', 'BANK_VIEW', 'CONT_VIEW'],
                children: [
                    { href: routesConfig.user, label: 'All employees', role: 'USER_VIEW' },
                    { href: routesConfig.userCreate, label: 'Add employee', role: 'USER_ADD' },
                    { href: routesConfig.userBank, label: 'Bank accounts', role: 'BANK_VIEW' },
                    { href: routesConfig.userContracts, label: 'Contracts', role: 'CONT_VIEW' },
                ],
            },
        ],
    },
    {
        id: 'time',
        label: 'Time',
        items: [
            { href: routesConfig.attendance, label: 'Attendance', icon: 'fas fa-clock' },
            { href: routesConfig.leaveManagement, label: 'Leave management', icon: 'fas fa-plane-departure' },
            {
                href: routesConfig.leave,
                label: 'Leave requests',
                icon: 'fas fa-envelope-open-text',
                permission: ['REQ_VIEW', 'REQ_APPROVALS', 'HIST_VIEW'],
                children: [
                    { href: routesConfig.leave, label: 'All requests', role: 'REQ_VIEW' },
                    { href: routesConfig.leaveApprovals, label: 'Approvals', role: 'REQ_APPROVALS' },
                    { href: routesConfig.leaveHs, label: 'History', role: 'HIST_VIEW' },
                ],
            },
            {
                href: routesConfig.checks,
                label: 'Check in',
                icon: 'fas fa-calendar-check',
                permission: ['ATTD_ADD', 'ATTD_VIEW'],
                children: [
                    { href: routesConfig.checks, label: 'All records', role: 'ATTD_VIEW' },
                    { href: routesConfig.checkCreate, label: 'Record check-in', role: 'ATTD_ADD' },
                    { href: routesConfig.checkCalendar, label: 'Time table' },
                ],
            },
            {
                href: routesConfig.holidays,
                label: 'Holidays',
                icon: 'fas fa-umbrella-beach',
                permission: ['HOLI_VIEW', 'LEAV_VIEW'],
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
            { href: routesConfig.recruitment, label: 'Recruitment', icon: 'fas fa-briefcase' },
            { href: routesConfig.performance, label: 'Performance', icon: 'fas fa-chart-line' },
            {
                href: routesConfig.checkcv,
                label: 'CV screening',
                icon: 'fas fa-file-circle-check',
                children: [
                    { href: routesConfig.listcv, label: 'Candidate list' },
                    { href: routesConfig.checkcv, label: 'Filter CV' },
                ],
            },
        ],
    },
    {
        id: 'payroll',
        label: 'Payroll',
        items: [
            {
                href: routesConfig.salary,
                label: 'Payroll',
                icon: 'fas fa-money-bill-transfer',
                permission: ['SAFI_VIEW', 'SAUP_VIEW', 'SALA_VIEW', 'CATG_VIEW', 'CALC_VIEW'],
                children: [
                    { href: routesConfig.salary, label: 'Fixed salary', role: 'SAFI_VIEW' },
                    { href: routesConfig.salaryDynamic, label: 'Monthly salary', role: 'SAUP_VIEW' },
                    { href: routesConfig.salaryTable, label: 'Salary tables', role: 'SALA_VIEW' },
                    { href: routesConfig.salaryCategories, label: 'Categories', role: 'CATG_VIEW' },
                    { href: routesConfig.salaryFormulas, label: 'Formulas', role: 'CALC_VIEW' },
                ],
            },
            {
                href: routesConfig.advances,
                label: 'Salary advances',
                icon: 'fas fa-hand-holding-dollar',
                permission: ['ADV_ADD', 'ADV_VIEW', 'ADV_APPROVALS'],
                children: [
                    { href: routesConfig.advances, label: 'All requests', role: 'ADV_VIEW' },
                    { href: routesConfig.advanceCreate, label: 'Create request', role: 'ADV_ADD' },
                    { href: routesConfig.advanceApprovals, label: 'Approvals', role: 'ADV_APPROVALS' },
                ],
            },
        ],
    },
    {
        id: 'system',
        label: 'System',
        items: [
            { href: routesConfig.notifications, label: 'Notifications', icon: 'fas fa-bell' },
            {
                href: routesConfig.offices,
                label: 'Company',
                icon: 'fas fa-building',
                permission: ['COMP_VIEW', 'OFF_VIEW'],
                children: [
                    { href: routesConfig.offices, label: 'Office information', role: 'COMP_VIEW' },
                    { href: routesConfig.officeStructures, label: 'Company structure', role: 'OFF_VIEW' },
                    { href: routesConfig.officeSetup, label: 'Company setup' },
                ],
            },
            {
                href: routesConfig.role,
                label: 'Access roles',
                icon: 'fas fa-user-shield',
                permission: ['PERM_ADD', 'PERM_VIEW'],
                children: [
                    { href: routesConfig.role, label: 'Role list', role: 'PERM_VIEW' },
                    { href: routesConfig.roleCreate, label: 'Add role', role: 'PERM_ADD' },
                ],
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
 * but ANY longer matching item wins — so `/salary/table` highlights "Salary
 * tables", never the parent "Payroll" umbrella item "Fixed salary" (`/salary`
 * is a prefix of every payroll child).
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

