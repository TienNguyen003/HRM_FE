const routes = {
    // Public website routes (no authentication required).
    home: '/',
    about: '/about',
    careers: '/careers',
    jobDetail: '/careers/:slug',
    apply: '/apply/:slug',
    contact: '/contact',

    // Internal dashboard (protected by the application shell + auth context).
    dashboardHome: '/dashboard',

    login: '/login',
    role: '/roles',

    user: '/users',
    userDirectory: '/people/directory',
    employeeProfile: '/people/directory/:id',
    userCreate: '/users/create',
    userEdit: '/users/edit/:name',
    userRsPass: '/users/reset-password/:name',
    userBank: '/users/bank_account',
    userContracts: '/users/contracts',
    userChangePass: '/users/change-pass',

    leave: '/day_off_letters',
    leaveCreate: '/day_off_letters/create',
    leaveEdit: '/day_off_letters/edit/:name',
    leaveApprovals: '/day_off_letters/approvals',
    leaveApprovalsEdit: '/day_off_letters/approval/:name',
    leaveHs: '/day_off_letters/sabbatical_leave_logs',

    checks: '/checks',
    checkCalendar: '/checks/calendar',

    advances: '/advances',
    advanceApprovals: '/advances/approvals',

    salary: '/salary',
    salaryCreate: '/salary/create',
    salaryEdit: '/salary/edit/:name',
    salaryDynamic: '/salary/dynamic_values',
    salaryDynamiCreate: '/salary/dynamic_values/create',
    salaryDynamiEdit: '/salary/dynamic_values/edit/:name',
    salaryTable: '/salary/table',
    salaryTableDetail: '/salary/table/view/:name',
    salaryTableCreate: '/salary/table/create',
    salaryCategories: '/salary/categories',
    salaryCategoriesCreate: '/salary/categories/create',
    salaryCategoriesEdit: '/salary/categories/edit/:name',
    salaryFormulas: '/salary/formulas',
    salaryFormulasCreate: '/salary/formulas/create',
    salaryFormulasEdit: '/salary/formulas/edit/:name',

    holidays: '/holidays',
    holidayDayOff: '/holidays/day_off',

    offices: '/offices',
    officesCreate: '/offices/create',
    officesEdit: '/offices/edit/:name',
    officeStructures: '/offices/structures',
    officeStructuresCreate: '/offices/structures/create',
    officeStructuresEdit: '/offices/structures/edit/:name',
    officeSetup: '/offices/setup',

    checkcv: '/check-cv',
    listcv: '/list-cv',
    candidateScoring: '/cv/assess/:candidateId',

    organization: '/organization',
    recruitment: '/recruitment',
    recruitmentPositions: '/recruitment/positions',
    recruitmentCandidates: '/recruitment/candidates',
    recruitmentInterviews: '/recruitment/interviews',
    performance: '/performance',
    notifications: '/notifications',

    reports: '/reports',
    reportsPayroll: '/reports/payroll',
    reportsAttendance: '/reports/attendance',
    reportsLeave: '/reports/leave',
    dashboard: '/dashboard',
    dashboardStats: '/dashboard/stats',
    tasks: '/tasks',
    myTasks: '/tasks/me',
    documents: '/documents',
    attendance: '/attendance',
    leaveManagement: '/leave-management',
    people: '/people',
};

export default routes;
