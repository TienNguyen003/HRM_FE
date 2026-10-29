import fs from 'fs';
import {
  DEPARTMENTS, LOCATIONS, EMPLOYMENT_TYPES, EMPLOYEE_STATUSES, ATTENDANCE_STATUSES,
  LEAVE_TYPES, LEAVE_STATUSES, RECRUITMENT_STAGES, GOAL_PRIORITIES,
  createInitialEmployees, createInitialAttendance, createInitialDocuments,
  createInitialLeaveRequests, createInitialLeaveBalances, createInitialActivity,
  createInitialPositions, createInitialCandidates, createInitialInterviews,
  createInitialGoals, createInitialKpis, createInitialReviews, createInitialFeedback,
  createInitialNotifications, createEmployeeGrowth,
} from './mockHrmStore.mjs';

const employees = createInitialEmployees();
const attendanceRecords = createInitialAttendance(employees);
const documents = createInitialDocuments();
const leaveRequests = createInitialLeaveRequests();
const leaveBalances = createInitialLeaveBalances(employees);
const activityLog = createInitialActivity();
const candidates = createInitialCandidates();
const interviews = createInitialInterviews();
const goals = createInitialGoals();
const kpis = createInitialKpis();
const reviews = createInitialReviews();
const feedback = createInitialFeedback();
const notifications = createInitialNotifications();
const positions = createInitialPositions();
const growth = createEmployeeGrowth();

const out = {
  meta: { departments: DEPARTMENTS, locations: LOCATIONS, employmentTypes: EMPLOYMENT_TYPES,
    employeeStatuses: EMPLOYEE_STATUSES, attendanceStatuses: ATTENDANCE_STATUSES,
    leaveTypes: LEAVE_TYPES, leaveStatuses: LEAVE_STATUSES, recruitmentStages: RECRUITMENT_STAGES,
    goalPriorities: GOAL_PRIORITIES },
  employees, attendanceRecords, documents, leaveRequests, leaveBalances, activityLog,
  candidates, interviews, goals, kpis, reviews, feedback, notifications, positions, growth,
};
fs.writeFileSync('D:/Spring Boot/My Project/HRM_BE/hrm/src/main/resources/hrm-seed.json', JSON.stringify(out, null, 2));
console.log('written');
