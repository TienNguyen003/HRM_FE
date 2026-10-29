import { mockHrmService, resetMockHrmData } from './mockHrmService';

beforeEach(() => {
  resetMockHrmData();
});

test('filters mock employees by search term', async () => {
  const result = await mockHrmService.getEmployeeDirectory({ search: 'Engineering' });

  expect(result.items.length).toBeGreaterThan(0);
  expect(result.items.every((employee) => employee.department === 'Engineering' || employee.position.toLowerCase().includes('engineering'))).toBe(true);
});

test('creates and updates a mock employee', async () => {
  const created = await mockHrmService.createEmployee({
    firstName: 'Test',
    lastName: 'Employee',
    email: 'test.employee@example.com',
    department: 'Engineering',
  });
  const updated = await mockHrmService.updateEmployee(created.id, { position: 'QA Engineer' });

  expect(created.name).toBe('Test Employee');
  expect(updated.position).toBe('QA Engineer');
});

test('returns performance and notification mock workspaces', async () => {
  const performance = await mockHrmService.getPerformanceOverview();
  const notifications = await mockHrmService.getNotifications();

  expect(performance.goals.length).toBeGreaterThan(0);
  expect(performance.feedback.length).toBeGreaterThan(0);
  expect(performance.kpis.length).toBeGreaterThan(0);
  expect(notifications.some((notification) => notification.unread)).toBe(true);
});

test('paginates and sorts the employee directory', async () => {
  const firstPage = await mockHrmService.getEmployeeDirectory({ page: 1, pageSize: 2, sort: 'name', sortDirection: 'asc' });

  expect(firstPage.items).toHaveLength(2);
  expect(firstPage.total).toBeGreaterThan(2);
  expect(firstPage.totalPages).toBeGreaterThan(1);
  expect(firstPage.items[0].name.localeCompare(firstPage.items[1].name)).toBeLessThanOrEqual(0);

  const descending = await mockHrmService.getEmployeeDirectory({ page: 1, pageSize: 2, sort: 'name', sortDirection: 'desc' });
  expect(descending.items[0].name.localeCompare(firstPage.items[0].name)).toBeGreaterThan(0);
});

test('creates an employee and seeds related records', async () => {
  const created = await mockHrmService.createEmployee({
    firstName: 'Test',
    lastName: 'Employee',
    email: 'test.employee@example.com',
    department: 'Engineering',
  });

  expect(created.id).toMatch(/^EMP-\d{5}$/);
  const profile = await mockHrmService.getEmployeeById(created.id);
  expect(profile.attendance.length).toBeGreaterThan(0);
  expect(profile.balance).not.toBeNull();
  expect(profile.activity.some((entry) => entry.type === 'Employee created')).toBe(true);
});

test('deletes an employee together with related records', async () => {
  const before = await mockHrmService.getEmployeeSummary();
  const result = await mockHrmService.deleteEmployee('EMP-00124');

  expect(result.id).toBe('EMP-00124');
  const after = await mockHrmService.getEmployeeSummary();
  expect(after.total).toBe(before.total - 1);
  expect(await mockHrmService.getEmployeeById('EMP-00124')).toBeNull();
});

test('returns full attendance history for every employee', async () => {
  const records = await mockHrmService.getAttendanceRecords({ pageSize: 1000 });

  expect(records.allItems.length).toBeGreaterThan(0);
  expect(new Set(records.allItems.map((record) => record.employeeId)).size).toBeGreaterThan(1);

  const late = await mockHrmService.getAttendanceRecords({ status: 'Late', pageSize: 1000 });
  expect(late.allItems.every((record) => record.status === 'Late')).toBe(true);
});

test('builds an attendance calendar for the selected month', async () => {
  const calendar = await mockHrmService.getAttendanceCalendar('2026-09');

  expect(calendar.cells).toHaveLength(30);
  expect(calendar.weekdays).toHaveLength(7);
  expect(calendar.cells.some((cell) => cell.present > 0)).toBe(true);
});

test('runs the leave approval workflow and updates the balance', async () => {
  const pending = await mockHrmService.getLeaveRequests({ status: 'Pending' });
  const request = pending.items[0];
  expect(request.status).toBe('Pending');

  const updated = await mockHrmService.updateLeaveStatus(request.id, 'Approved', 'Tran Thi Mai');
  expect(updated.status).toBe('Approved');
  expect(updated.approver).toBe('Tran Thi Mai');

  const stillPending = await mockHrmService.getLeaveRequests({ status: 'Pending' });
  expect(stillPending.items.some((item) => item.id === request.id)).toBe(false);
});

test('rejects an unknown leave status', async () => {
  const result = await mockHrmService.updateLeaveStatus('LV-001', 'Archived');
  expect(result).toBeNull();
});

test('creates a leave request and routes it to the manager', async () => {
  const created = await mockHrmService.createLeaveRequest({
    employeeId: 'EMP-00124',
    type: 'Annual Leave',
    start: '2026-11-02',
    end: '2026-11-04',
    days: 3,
    reason: 'Family trip',
  });

  expect(created.status).toBe('Pending');
  expect(created.approver).toBe('Tran Thi Mai');
  expect(created.id).toMatch(/^LV-\d{3}$/);
});

test('builds the organization hierarchy from reporting lines', async () => {
  const chart = await mockHrmService.getOrganizationChart();

  expect(chart.root.manager).toBe('Board of Directors');
  expect(chart.root.reports.length).toBeGreaterThan(0);

  const overview = await mockHrmService.getOrganizationOverview();
  expect(overview.departments.every((department) => Array.isArray(department.members))).toBe(true);
  expect(overview.departments.reduce((sum, department) => sum + department.headcount, 0)).toBe(overview.total);
});

test('resolves a department detail record that matches the overview', async () => {
  const overview = await mockHrmService.getOrganizationOverview();
  const target = overview.departments.find((department) => department.headcount > 0);
  const detail = await mockHrmService.getDepartmentDetail(target.name);

  expect(detail.name).toBe(target.name);
  expect(detail.headcount).toBe(target.headcount);
  expect(detail.members).toHaveLength(target.headcount);
  expect(detail.members.every((member) => Boolean(member.name && member.position && member.status))).toBe(true);
  expect(detail.manager).toBeTruthy();
  expect(detail.members.some((member) => member.id === detail.manager.id)).toBe(true);

  // Position distribution must reconcile with the roster.
  expect(detail.positions.reduce((sum, entry) => sum + entry.value, 0)).toBe(detail.headcount);
  expect(detail.employmentTypes.reduce((sum, entry) => sum + entry.value, 0)).toBe(detail.headcount);
  expect(detail.averageTenureYears).toBeGreaterThanOrEqual(0);

  const attendanceTotal = Object.values(detail.attendanceToday).reduce((sum, value) => sum + value, 0);
  expect(attendanceTotal).toBeLessThanOrEqual(detail.headcount);
});

test('returns null for an unknown department detail', async () => {
  expect(await mockHrmService.getDepartmentDetail('Does Not Exist')).toBeNull();
  expect(await mockHrmService.getDepartmentDetail('')).toBeNull();
});

test('moves a candidate through the hiring pipeline and records history', async () => {
  const updated = await mockHrmService.updateCandidateStage('CAN-1001', 'Screening');

  expect(updated.stage).toBe('Screening');
  expect(updated.stageHistory[updated.stageHistory.length - 1].stage).toBe('Screening');
  expect(await mockHrmService.updateCandidateStage('CAN-1001', 'Unknown stage')).toBeNull();
});

test('recruitment summary aggregates stay consistent with the pipeline data', async () => {
  const [overview, summary] = await Promise.all([
    mockHrmService.getRecruitmentOverview(),
    mockHrmService.getRecruitmentSummary(),
  ]);

  expect(summary.totalCandidates).toBe(overview.candidates.length);
  expect(summary.openPositions).toBe(overview.positions.filter((position) => position.status === 'Open').length);
  expect(summary.interviewing).toBe(overview.candidates.filter((candidate) => candidate.stage === 'Interview').length);
  expect(summary.offers).toBe(overview.candidates.filter((candidate) => candidate.stage === 'Offer').length);
  expect(summary.hired).toBe(overview.candidates.filter((candidate) => candidate.stage === 'Hired').length);

  expect(summary.pipeline.reduce((sum, stage) => sum + stage.value, 0)).toBe(overview.candidates.length);
  expect(summary.interviews.every((interview) => interview.candidateName && interview.date && interview.status)).toBe(true);
});

test('scheduling an interview surfaces it in the recruitment summary', async () => {
  const before = await mockHrmService.getRecruitmentSummary();
  await mockHrmService.scheduleInterview({
    candidateId: 'CAN-1001',
    date: '2026-10-05',
    time: '15:00',
    duration: 30,
    mode: 'Google Meet',
    interviewer: 'Nguyen Quynh Anh',
  });
  const after = await mockHrmService.getRecruitmentSummary();

  expect(after.interviews.length).toBeGreaterThanOrEqual(before.interviews.length);
  expect(after.interviews.some((interview) => interview.date === '2026-10-05')).toBe(true);
});

test('schedules an interview for a candidate', async () => {
  const interview = await mockHrmService.scheduleInterview({
    candidateId: 'CAN-1002',
    date: '2026-10-01',
    time: '11:00',
    duration: 45,
    mode: 'On-site',
    interviewer: 'Tran Thi Mai',
  });

  expect(interview.candidateName).toBe('Tran Gia Bao');
  const detail = await mockHrmService.getCandidateById('CAN-1002');
  expect(detail.interviews.some((item) => item.id === interview.id)).toBe(true);
});

test('exposes dashboard metrics and charts for the overview page', async () => {
  const dashboard = await mockHrmService.getDashboardOverview();

  expect(dashboard.metrics.totalEmployees).toBeGreaterThan(0);
  expect(dashboard.growth.length).toBeGreaterThan(1);
  expect(dashboard.departmentDistribution.length).toBeGreaterThan(0);
  expect(dashboard.leaveStats.some((item) => item.name === 'Pending')).toBe(true);
});

test('tracks unread notification state', async () => {
  const unreadBefore = await mockHrmService.getUnreadNotificationCount();
  expect(unreadBefore).toBeGreaterThan(0);

  await mockHrmService.markAllNotificationsRead();
  expect(await mockHrmService.getUnreadNotificationCount()).toBe(0);
});

test('adds and removes an employee document', async () => {
  const created = await mockHrmService.addEmployeeDocument('EMP-00124', { name: 'Passport.pdf', type: 'Identity' });
  expect(created.name).toBe('Passport.pdf');

  await mockHrmService.removeEmployeeDocument(created.id);
  const profile = await mockHrmService.getEmployeeById('EMP-00124');
  expect(profile.documents.some((document) => document.id === created.id)).toBe(false);
});

test('detects duplicate and available employee IDs', async () => {
  expect(await mockHrmService.isEmployeeIdAvailable('EMP-00124')).toBe(false);
  expect(await mockHrmService.isEmployeeIdAvailable('emp-00124')).toBe(false);
  expect(await mockHrmService.isEmployeeIdAvailable('EMP-99999')).toBe(true);
  expect(await mockHrmService.isEmployeeIdAvailable('')).toBe(true);
});

test('honours a user-supplied employee ID when it is free', async () => {
  const created = await mockHrmService.createEmployee({
    employeeId: 'EMP-77777',
    firstName: 'Custom',
    lastName: 'Identifier',
    email: 'custom.id@example.com',
  });

  expect(created.id).toBe('EMP-77777');
  expect(await mockHrmService.isEmployeeIdAvailable('EMP-77777')).toBe(false);
});

test('ignores an invalid or duplicate employee ID and generates one', async () => {
  const duplicate = await mockHrmService.createEmployee({ employeeId: 'EMP-00124', firstName: 'Dupe', lastName: 'Id' });
  expect(duplicate.id).not.toBe('EMP-00124');

  const malformed = await mockHrmService.createEmployee({ employeeId: 'not-an-id', firstName: 'Bad', lastName: 'Format' });
  expect(malformed.id).toMatch(/^EMP-\d{5}$/);
});

test('returns a leave request with its approval timeline', async () => {
  const pending = await mockHrmService.getLeaveById('LV-003');
  expect(pending.status).toBe('Pending');
  expect(pending.timeline).toHaveLength(3);
  expect(pending.timeline.map((step) => step.state)).toEqual(['done', 'current', 'upcoming']);

  const approved = await mockHrmService.getLeaveById('LV-001');
  expect(approved.timeline.every((step) => step.state === 'done')).toBe(true);
  expect(await mockHrmService.getLeaveById('LV-999')).toBeNull();
});

test('updates goal progress and derives at-risk status', async () => {
  const improved = await mockHrmService.updateGoalProgress('GOAL-03', 85);
  expect(improved.progress).toBe(85);
  expect(improved.status).toBe('On Track');

  const declined = await mockHrmService.updateGoalProgress('GOAL-03', 10);
  expect(declined.status).toBe('At Risk');

  const clamped = await mockHrmService.updateGoalProgress('GOAL-03', 500);
  expect(clamped.progress).toBe(100);
});

test('returns a single review by id', async () => {
  const review = await mockHrmService.getReviewById('REV-01');
  expect(review.employee).toBe('Nguyen Van An');
  expect(review.strengths).toBeTruthy();
  expect(await mockHrmService.getReviewById('REV-999')).toBeNull();
});

test('exposes filter metadata for forms', async () => {
  const options = await mockHrmService.getFilterOptions();

  expect(options.departments).toContain('Engineering');
  expect(options.employeeStatuses).toContain('Active');
  expect(options.attendanceStatuses).toContain('Late');
  expect(options.leaveStatuses).toEqual(expect.arrayContaining(['Pending', 'Approved']));
  expect(options.recruitmentStages).toContain('Interview');
});


