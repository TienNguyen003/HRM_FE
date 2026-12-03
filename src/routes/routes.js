import routesConfig from '../config/routes';

// pages
import People from '../component/hrm/dashboard/People';
import Login from '../component/ingredient/login/login';
import { Role } from '../component/ingredient/Role/index';
import { Bank, Contract } from '../component/ingredient/User/index';
import { Calendar, Checks } from '../component/ingredient/Timekeepting/index';
import { Advances } from '../component/ingredient/Advances/index';
import { Holidays, DayOff } from '../component/ingredient/Holidays/index';
import { Office, Structures, Setups, CreateOffice, CreateStruct } from '../component/ingredient/Office/index';
import { CheckCV, ListCV } from '../component/ingredient/CheckCV/index';
import EmployeeDirectory from '../component/hrm/employee/EmployeeDirectory';
import EmployeeProfile from '../component/hrm/employee/EmployeeProfile';
import Recruitment from '../component/hrm/recruitment/Recruitment';
import Positions from '../component/hrm/recruitment/Positions';
import Candidates from '../component/hrm/recruitment/Candidates';
import Interviews from '../component/hrm/recruitment/Interviews';
import Performance from '../component/hrm/performance/Performance';
import NotificationCenter from '../component/hrm/notifications/NotificationCenter';
import Organization from '../component/hrm/organization/Organization';
import Dashboard from '../component/hrm/dashboard/Dashboard';
import Reports from '../component/hrm/reports/Reports';
import Attendance from '../component/hrm/attendance/Attendance';
import LeaveManagement from '../component/hrm/leave/LeaveManagement';
import Payroll from '../component/hrm/payroll/Payroll';
import CandidateScoring from '../component/hrm/recruitment/CandidateScoring';
import Tasks from '../component/hrm/tasks/Tasks';
import Documents from '../component/hrm/documents/Documents';

// public routes
const publicRoutes = [
    // The legacy landing dashboard lives at `/`. It is superseded by the
    // role-aware dashboard, so both URLs resolve to the same experience while
    // existing `/` deep links (and the ErrorBoundary fallback) keep working.
    { path: routesConfig.home, component: Dashboard },
    { path: routesConfig.login, component: Login },

    { path: routesConfig.role, component: Role },

    // `/users` legacy screens are superseded by the Employee directory; keep
    // the URLs reachable but render the modern directory/profile instead.
    { path: routesConfig.user, component: EmployeeDirectory },
    { path: routesConfig.userDirectory, component: EmployeeDirectory },
    { path: routesConfig.employeeProfile, component: EmployeeProfile },
    { path: routesConfig.userCreate, component: EmployeeDirectory },
    { path: routesConfig.userEdit, component: EmployeeDirectory },
    { path: routesConfig.userRsPass, component: EmployeeDirectory },
    // Bank accounts and contracts remain first-class screens (own top-level nav items).
    { path: routesConfig.userBank, component: Bank },
    { path: routesConfig.userContracts, component: Contract },
    { path: routesConfig.userChangePass, component: EmployeeDirectory },

    // Legacy `/day_off_letters/*` URLs render the unified Leave management screen.
    { path: routesConfig.leave, component: LeaveManagement },
    { path: routesConfig.leaveCreate, component: LeaveManagement },
    { path: routesConfig.leaveEdit, component: LeaveManagement },
    { path: routesConfig.leaveApprovals, component: LeaveManagement },
    { path: routesConfig.leaveApprovalsEdit, component: LeaveManagement },
    { path: routesConfig.leaveHs, component: LeaveManagement },

    { path: routesConfig.checks, component: Checks },
    { path: routesConfig.checkCalendar, component: Calendar },

    { path: routesConfig.advances, component: Advances },
    { path: routesConfig.advanceApprovals, component: Advances },

    // Modern payroll module replaces legacy salary pages; keep legacy create/edit/detail paths reachable.
    { path: routesConfig.salary, component: Payroll },
    { path: routesConfig.salaryCreate, component: Payroll },
    { path: routesConfig.salaryEdit, component: Payroll },
    { path: routesConfig.salaryDynamic, component: Payroll },
    { path: routesConfig.salaryDynamiCreate, component: Payroll },
    { path: routesConfig.salaryDynamiEdit, component: Payroll },
    { path: routesConfig.salaryTable, component: Payroll },
    { path: routesConfig.salaryTableCreate, component: Payroll },
    { path: routesConfig.salaryTableDetail, component: Payroll },
    { path: routesConfig.salaryCategories, component: Payroll },
    { path: routesConfig.salaryCategoriesCreate, component: Payroll },
    { path: routesConfig.salaryCategoriesEdit, component: Payroll },
    { path: routesConfig.salaryFormulas, component: Payroll },
    { path: routesConfig.salaryFormulasCreate, component: Payroll },
    { path: routesConfig.salaryFormulasEdit, component: Payroll },

    { path: routesConfig.holidays, component: Holidays },
    { path: routesConfig.holidayDayOff, component: DayOff },

    { path: routesConfig.offices, component: Office },
    { path: routesConfig.officesCreate, component: CreateOffice },
    { path: routesConfig.officesEdit, component: CreateOffice },
    { path: routesConfig.officeStructures, component: Structures },
    { path: routesConfig.officeStructuresCreate, component: CreateStruct },
    { path: routesConfig.officeStructuresEdit, component: CreateStruct },
    { path: routesConfig.officeSetup, component: Setups },

    { path: routesConfig.checkcv, component: CheckCV },
    { path: routesConfig.listcv, component: ListCV },
    { path: routesConfig.candidateScoring, component: CandidateScoring },
    { path: routesConfig.organization, component: Organization },
    { path: routesConfig.recruitment, component: Recruitment },
    { path: routesConfig.recruitmentPositions, component: Positions },
    { path: routesConfig.recruitmentCandidates, component: Candidates },
    { path: routesConfig.recruitmentInterviews, component: Interviews },
    { path: routesConfig.performance, component: Performance },
    { path: routesConfig.notifications, component: NotificationCenter },

    { path: routesConfig.people, component: People },
    { path: routesConfig.dashboard, component: Dashboard },
    // Tasks: /tasks/me needs only authentication; /tasks needs TASK_VIEW.
    { path: routesConfig.myTasks, component: Tasks },
    { path: routesConfig.tasks, component: Tasks },
    // Documents & file upload: FILE_MANAGE (read also with EMP_VIEW/SELF_VIEW).
    { path: routesConfig.documents, component: Documents },
    { path: routesConfig.reports, component: Reports },
    { path: routesConfig.reportsPayroll, component: Reports },
    { path: routesConfig.reportsAttendance, component: Reports },
    { path: routesConfig.reportsLeave, component: Reports },
    { path: routesConfig.attendance, component: Attendance },
    { path: routesConfig.leaveManagement, component: LeaveManagement },
];
const privateRoutes = [];

export { publicRoutes, privateRoutes };