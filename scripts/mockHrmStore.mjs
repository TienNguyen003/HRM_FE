/**
 * Centralised in-memory HRM dataset.
 *
 * The UI never imports this module directly: pages only talk to the services in
 * `src/services/mockHrmService.js`. Keeping data in one store means replacing
 * these arrays with HTTP calls later does not require touching any component.
 */

export const DEPARTMENTS = ['Engineering', 'Product & Design', 'People & Culture', 'Finance', 'Executive'];
export const LOCATIONS = ['Ho Chi Minh City', 'Hanoi', 'Da Nang'];
export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract'];
export const EMPLOYEE_STATUSES = ['Active', 'On Leave', 'Inactive'];
export const ATTENDANCE_STATUSES = ['Present', 'Late', 'Absent', 'On Leave', 'Working From Home'];
export const LEAVE_TYPES = ['Annual Leave', 'Sick Leave', 'Unpaid Leave', 'Maternity Leave', 'Marriage Leave'];
export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected', 'Cancelled'];
export const RECRUITMENT_STAGES = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
export const GOAL_PRIORITIES = ['High', 'Medium', 'Low'];

const buildEmployee = (employee) => ({
    dateOfBirth: '01 Jan 1993',
    address: '',
    emergencyContact: { name: '', relation: 'Family', phone: '' },
    ...employee,
});

export const createInitialEmployees = () => [
    buildEmployee({
        id: 'EMP-00124', name: 'Nguyen Van An', initials: 'NA', position: 'Senior Software Engineer',
        department: 'Engineering', manager: 'Tran Thi Mai', employmentType: 'Full-time', status: 'Active',
        joinedDate: '14 Mar 2022', joinedDateIso: '2022-03-14', email: 'an.nguyen@northstar.io', phone: '+84 090 123 4567',
        location: 'Ho Chi Minh City', attendanceRate: 98, leaveBalance: 14, goals: 4,
        dateOfBirth: '12 Jun 1994', address: '45 Nguyen Hue, District 1, Ho Chi Minh City',
        emergencyContact: { name: 'Pham Thi Lan', relation: 'Spouse', phone: '+84 090 888 7766' },
    }),
    buildEmployee({
        id: 'EMP-00125', name: 'Tran Thi Mai', initials: 'TM', position: 'Engineering Manager',
        department: 'Engineering', manager: 'Pham Minh Duc', employmentType: 'Full-time', status: 'Active',
        joinedDate: '03 Aug 2020', joinedDateIso: '2020-08-03', email: 'mai.tran@northstar.io', phone: '+84 090 234 5678',
        location: 'Ho Chi Minh City', attendanceRate: 99, leaveBalance: 18, goals: 5,
        dateOfBirth: '04 Feb 1990', address: '12 Le Loi, District 1, Ho Chi Minh City',
        emergencyContact: { name: 'Nguyen Van Hieu', relation: 'Spouse', phone: '+84 090 777 6655' },
    }),
    buildEmployee({
        id: 'EMP-00126', name: 'Le Hoang Nam', initials: 'LN', position: 'Product Designer',
        department: 'Product & Design', manager: 'Nguyen Quynh Anh', employmentType: 'Full-time', status: 'On Leave',
        joinedDate: '09 Jan 2023', joinedDateIso: '2023-01-09', email: 'nam.le@northstar.io', phone: '+84 091 345 6789',
        location: 'Hanoi', attendanceRate: 95, leaveBalance: 8, goals: 3,
        dateOfBirth: '21 Sep 1995', address: '78 Ba Trieu, Hanoi',
        emergencyContact: { name: 'Vu Thi Trang', relation: 'Sister', phone: '+84 091 666 5544' },
    }),
    buildEmployee({
        id: 'EMP-00127', name: 'Nguyen Quynh Anh', initials: 'QA', position: 'Product Lead',
        department: 'Product & Design', manager: 'Pham Minh Duc', employmentType: 'Full-time', status: 'Active',
        joinedDate: '15 Nov 2021', joinedDateIso: '2021-11-15', email: 'anh.nguyen@northstar.io', phone: '+84 090 456 7890',
        location: 'Hanoi', attendanceRate: 97, leaveBalance: 12, goals: 6,
        dateOfBirth: '18 Mar 1992', address: '210 Ba Trieu, Hanoi',
        emergencyContact: { name: 'Do Thanh Tung', relation: 'Sibling', phone: '+84 090 555 4433' },
    }),
    buildEmployee({
        id: 'EMP-00128', name: 'Pham Minh Duc', initials: 'PD', position: 'Chief Operating Officer',
        department: 'Executive', manager: 'Board of Directors', employmentType: 'Full-time', status: 'Active',
        joinedDate: '01 Apr 2019', joinedDateIso: '2019-04-01', email: 'duc.pham@northstar.io', phone: '+84 090 567 8901',
        location: 'Ho Chi Minh City', attendanceRate: 100, leaveBalance: 20, goals: 7,
        dateOfBirth: '09 Nov 1985', address: '15 Nguyen Van Linh, Binh Thanh, Ho Chi Minh City',
        emergencyContact: { name: 'Tran Thi Bich', relation: 'Spouse', phone: '+84 090 444 3322' },
    }),
    buildEmployee({
        id: 'EMP-00129', name: 'Vu Thanh Ha', initials: 'VH', position: 'People Operations Specialist',
        department: 'People & Culture', manager: 'Nguyen Quynh Anh', employmentType: 'Full-time', status: 'Active',
        joinedDate: '19 Feb 2024', joinedDateIso: '2024-02-19', email: 'ha.vu@northstar.io', phone: '+84 093 678 9012',
        location: 'Da Nang', attendanceRate: 96, leaveBalance: 16, goals: 3,
        dateOfBirth: '30 Jul 1996', address: '56 Hai Ba Trung, Da Nang',
        emergencyContact: { name: 'Vu Quang Minh', relation: 'Father', phone: '+84 093 333 2211' },
    }),
    buildEmployee({
        id: 'EMP-00130', name: 'Dao Gia Huy', initials: 'GH', position: 'Backend Engineer',
        department: 'Engineering', manager: 'Tran Thi Mai', employmentType: 'Contract', status: 'Inactive',
        joinedDate: '12 Jun 2023', joinedDateIso: '2023-06-12', email: 'huy.dao@northstar.io', phone: '+84 094 789 0123',
        location: 'Ho Chi Minh City', attendanceRate: 91, leaveBalance: 5, goals: 2,
        dateOfBirth: '05 Apr 1993', address: '90 Cach Mang Thang 8, Ho Chi Minh City',
        emergencyContact: { name: 'Dao Van Son', relation: 'Father', phone: '+84 094 222 1100' },
    }),
    buildEmployee({
        id: 'EMP-00131', name: 'Bui Kim Lan', initials: 'BL', position: 'Finance Analyst',
        department: 'Finance', manager: 'Pham Minh Duc', employmentType: 'Full-time', status: 'Active',
        joinedDate: '26 Sep 2022', joinedDateIso: '2022-09-26', email: 'lan.bui@northstar.io', phone: '+84 095 890 1234',
        location: 'Hanoi', attendanceRate: 98, leaveBalance: 13, goals: 4,
        dateOfBirth: '14 Dec 1994', address: '34 Duy Tan, Hanoi',
        emergencyContact: { name: 'Bui Van Thanh', relation: 'Father', phone: '+84 095 111 0099' },
    }),
];

/**
 * Attendance is generated deterministically so every employee has a full,
 * filterable history instead of a single hard-coded record.
 */
export const createAttendanceFor = (employee, employeeIndex = 0) => {
    const pattern = ['Present', 'Present', 'Late', 'Present', 'Present', 'Working From Home', 'Present', 'On Leave', 'Absent'];
    const rows = [];
    const base = new Date('2026-09-25T00:00:00');

    for (let offset = 0; offset < 14; offset += 1) {
        const date = new Date(base);
        date.setDate(base.getDate() - offset);
        const status = pattern[(offset + employeeIndex) % pattern.length];
        const isAway = status === 'Absent' || status === 'On Leave';
        const lateMinutes = status === 'Late' ? 18 + ((offset + employeeIndex) % 20) : 0;
        const checkInMinutes = 8 * 60 + 52 + lateMinutes + (offset % 4);
        const checkOutMinutes = 18 * 60 + (offset % 12);
        const workedMinutes = Math.max(0, checkOutMinutes - checkInMinutes);

        rows.push({
            id: `ATT-${employee.id}-${date.toISOString().slice(0, 10)}`,
            employeeId: employee.id,
            employeeName: employee.name,
            department: employee.department,
            date: date.toISOString().slice(0, 10),
            dateLabel: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
            weekday: date.toLocaleDateString('en-GB', { weekday: 'short' }),
            checkIn: isAway ? '--' : `${String(Math.floor(checkInMinutes / 60)).padStart(2, '0')}:${String(checkInMinutes % 60).padStart(2, '0')}`,
            checkOut: isAway ? '--' : `${String(Math.floor(checkOutMinutes / 60)).padStart(2, '0')}:${String(checkOutMinutes % 60).padStart(2, '0')}`,
            hours: isAway ? '0h 00m' : `${Math.floor(workedMinutes / 60)}h ${String(workedMinutes % 60).padStart(2, '0')}m`,
            lateMinutes,
            status,
        });
    }

    return rows;
};

export const createInitialAttendance = (employees) => employees.flatMap((employee, index) => createAttendanceFor(employee, index));

export const createInitialDocuments = () => [
    { id: 'DOC-01', employeeId: 'EMP-00124', name: 'Employment Contract.pdf', type: 'Contract', size: '2.4 MB', updated: '2 days ago', expires: null },
    { id: 'DOC-02', employeeId: 'EMP-00124', name: 'Identity Document.pdf', type: 'Identity', size: '1.1 MB', updated: '18 Mar 2024', expires: '16 Oct 2026' },
    { id: 'DOC-03', employeeId: 'EMP-00124', name: 'Backend Engineering Certificate.pdf', type: 'Certificate', size: '840 KB', updated: '05 Jan 2026', expires: null },
    { id: 'DOC-04', employeeId: 'EMP-00125', name: 'Employment Contract.pdf', type: 'Contract', size: '2.1 MB', updated: '12 Aug 2020', expires: null },
    { id: 'DOC-05', employeeId: 'EMP-00126', name: 'Portfolio 2026.pdf', type: 'Other', size: '5.8 MB', updated: '30 Aug 2026', expires: null },
    { id: 'DOC-06', employeeId: 'EMP-00127', name: 'Identity Document.pdf', type: 'Identity', size: '980 KB', updated: '04 Apr 2024', expires: '20 Jan 2027' },
    { id: 'DOC-07', employeeId: 'EMP-00128', name: 'Director Appointment Letter.pdf', type: 'Contract', size: '1.4 MB', updated: '01 Apr 2019', expires: null },
    { id: 'DOC-08', employeeId: 'EMP-00131', name: 'Employment Contract.pdf', type: 'Contract', size: '1.9 MB', updated: '26 Sep 2022', expires: null },
];

export const createInitialLeaveRequests = () => [
    { id: 'LV-001', employeeId: 'EMP-00124', employeeName: 'Nguyen Van An', type: 'Annual Leave', start: '2026-10-18', end: '2026-10-20', days: 3, status: 'Approved', approver: 'Tran Thi Mai', submitted: '2026-09-18', reason: 'Family trip' },
    { id: 'LV-002', employeeId: 'EMP-00126', employeeName: 'Le Hoang Nam', type: 'Annual Leave', start: '2026-09-22', end: '2026-09-26', days: 5, status: 'Approved', approver: 'Nguyen Quynh Anh', submitted: '2026-09-12', reason: 'Annual leave' },
    { id: 'LV-003', employeeId: 'EMP-00131', employeeName: 'Bui Kim Lan', type: 'Sick Leave', start: '2026-09-28', end: '2026-09-28', days: 1, status: 'Pending', approver: 'Pham Minh Duc', submitted: '2026-09-24', reason: 'Medical appointment' },
    { id: 'LV-004', employeeId: 'EMP-00129', employeeName: 'Vu Thanh Ha', type: 'Annual Leave', start: '2026-10-05', end: '2026-10-07', days: 3, status: 'Pending', approver: 'Nguyen Quynh Anh', submitted: '2026-09-23', reason: 'Personal leave' },
    { id: 'LV-005', employeeId: 'EMP-00125', employeeName: 'Tran Thi Mai', type: 'Unpaid Leave', start: '2026-08-10', end: '2026-08-11', days: 2, status: 'Rejected', approver: 'Pham Minh Duc', submitted: '2026-08-01', reason: 'Personal matters' },
    { id: 'LV-006', employeeId: 'EMP-00127', employeeName: 'Nguyen Quynh Anh', type: 'Annual Leave', start: '2026-09-14', end: '2026-09-15', days: 2, status: 'Cancelled', approver: 'Pham Minh Duc', submitted: '2026-09-01', reason: 'Short break' },
];

export const createInitialLeaveBalances = (employees) =>
    employees.map((employee) => ({
        id: employee.id,
        employeeId: employee.id,
        employeeName: employee.name,
        department: employee.department,
        annual: { total: 20, used: Math.max(0, 20 - (employee.leaveBalance ?? 0)), pending: 0 },
        sick: { total: 12, used: 2, pending: 0 },
        unpaid: { total: 0, used: 0, pending: 0 },
    }));

export const createInitialActivity = () => [
    { id: 'ACT-01', employeeId: 'EMP-00124', type: 'Profile updated', detail: 'Personal information was reviewed and updated.', date: 'Today, 09:42', icon: 'fas fa-user-pen', tone: 'info' },
    { id: 'ACT-02', employeeId: 'EMP-00124', type: 'Leave approved', detail: 'Annual leave request was approved by Tran Thi Mai.', date: 'Yesterday, 16:20', icon: 'fas fa-calendar-check', tone: 'success' },
    { id: 'ACT-03', employeeId: 'EMP-00124', type: 'Document uploaded', detail: 'Employment Contract.pdf was added to the profile.', date: '18 Sep 2026, 11:05', icon: 'fas fa-file-arrow-up', tone: 'primary' },
    { id: 'ACT-04', employeeId: 'EMP-00124', type: 'Department changed', detail: 'Moved from Platform to Engineering effective 01 Feb 2024.', date: '01 Feb 2024, 08:15', icon: 'fas fa-building-arrow-right', tone: 'warning' },
    { id: 'ACT-05', employeeId: 'EMP-00124', type: 'Employee created', detail: 'Employee record created by People Operations.', date: '14 Mar 2022, 09:02', icon: 'fas fa-user-plus', tone: 'success' },
    { id: 'ACT-06', employeeId: 'EMP-00125', type: 'Position updated', detail: 'Promoted to Engineering Manager.', date: '12 Feb 2023, 10:30', icon: 'fas fa-arrow-up-right-dots', tone: 'success' },
    { id: 'ACT-07', employeeId: 'EMP-00126', type: 'Leave approved', detail: 'Annual leave approved for 22–26 Sep 2026.', date: '12 Sep 2026, 14:02', icon: 'fas fa-calendar-check', tone: 'success' },
    { id: 'ACT-08', employeeId: 'EMP-00127', type: 'Profile updated', detail: 'Work location changed to Hanoi.', date: '02 Jun 2025, 11:45', icon: 'fas fa-user-pen', tone: 'info' },
    { id: 'ACT-09', employeeId: 'EMP-00131', type: 'Employee created', detail: 'Employee record created by People Operations.', date: '26 Sep 2022, 09:15', icon: 'fas fa-user-plus', tone: 'success' },
];

export const createInitialPositions = () => [
    { id: 'POS-01', title: 'Frontend Engineer', department: 'Engineering', location: 'Ho Chi Minh City', type: 'Full-time', status: 'Open', candidates: 18, created: '12 Sep 2026', openings: 2, description: 'Build and maintain the HRM web platform with React.' },
    { id: 'POS-02', title: 'Product Designer', department: 'Product & Design', location: 'Hanoi', type: 'Full-time', status: 'Open', candidates: 11, created: '05 Sep 2026', openings: 1, description: 'Own end-to-end product design for core HR workflows.' },
    { id: 'POS-03', title: 'Data Analyst', department: 'Finance', location: 'Hanoi', type: 'Full-time', status: 'Open', candidates: 8, created: '28 Aug 2026', openings: 1, description: 'Turn workforce data into decision-ready insights.' },
    { id: 'POS-04', title: 'Backend Engineer', department: 'Engineering', location: 'Remote', type: 'Contract', status: 'Closed', candidates: 14, created: '10 Jul 2026', openings: 0, description: 'Services and integrations for the HR platform.' },
];

export const createInitialCandidates = () => [
    { id: 'CAN-1001', name: 'Nguyen Thu Ha', initials: 'TH', role: 'Frontend Engineer', stage: 'Applied', applied: '24 Sep 2026', location: 'Ho Chi Minh City', rating: 4.6, email: 'ha.nguyen@example.com', phone: '+84 090 111 2233', experience: '4 years', source: 'LinkedIn', stageHistory: [{ stage: 'Applied', date: '24 Sep 2026' }] },
    { id: 'CAN-1002', name: 'Tran Gia Bao', initials: 'GB', role: 'Product Designer', stage: 'Screening', applied: '23 Sep 2026', location: 'Hanoi', rating: 4.2, email: 'bao.tran@example.com', phone: '+84 090 222 3344', experience: '3 years', source: 'Referral', stageHistory: [{ stage: 'Applied', date: '23 Sep 2026' }, { stage: 'Screening', date: '24 Sep 2026' }] },
    { id: 'CAN-1003', name: 'Pham Ngoc Lan', initials: 'NL', role: 'Backend Engineer', stage: 'Interview', applied: '21 Sep 2026', location: 'Da Nang', rating: 4.8, email: 'lan.pham@example.com', phone: '+84 090 333 4455', experience: '6 years', source: 'Career site', stageHistory: [{ stage: 'Applied', date: '21 Sep 2026' }, { stage: 'Screening', date: '22 Sep 2026' }, { stage: 'Interview', date: '24 Sep 2026' }] },
    { id: 'CAN-1004', name: 'Hoang Minh Khanh', initials: 'MK', role: 'People Partner', stage: 'Interview', applied: '19 Sep 2026', location: 'Hanoi', rating: 4.4, email: 'khanh.hoang@example.com', phone: '+84 090 444 5566', experience: '5 years', source: 'LinkedIn', stageHistory: [{ stage: 'Applied', date: '19 Sep 2026' }, { stage: 'Screening', date: '20 Sep 2026' }, { stage: 'Interview', date: '23 Sep 2026' }] },
    { id: 'CAN-1005', name: 'Do Thanh Tung', initials: 'TT', role: 'Data Analyst', stage: 'Offer', applied: '14 Sep 2026', location: 'Ho Chi Minh City', rating: 4.7, email: 'tung.do@example.com', phone: '+84 090 555 6677', experience: '3 years', source: 'Referral', stageHistory: [{ stage: 'Applied', date: '14 Sep 2026' }, { stage: 'Screening', date: '15 Sep 2026' }, { stage: 'Interview', date: '18 Sep 2026' }, { stage: 'Offer', date: '24 Sep 2026' }] },
    { id: 'CAN-1006', name: 'Nguyen Thanh Phong', initials: 'TP', role: 'Data Analyst', stage: 'Hired', applied: '02 Sep 2026', location: 'Hanoi', rating: 4.9, email: 'phong.nguyen@example.com', phone: '+84 090 666 7788', experience: '7 years', source: 'Career site', stageHistory: [{ stage: 'Applied', date: '02 Sep 2026' }, { stage: 'Screening', date: '03 Sep 2026' }, { stage: 'Interview', date: '08 Sep 2026' }, { stage: 'Offer', date: '15 Sep 2026' }, { stage: 'Hired', date: '22 Sep 2026' }] },
    { id: 'CAN-1007', name: 'Vu Ngoc Lan', initials: 'NL', role: 'Frontend Engineer', stage: 'Rejected', applied: '01 Sep 2026', location: 'Hanoi', rating: 3.9, email: 'lan.vu@example.com', phone: '+84 090 777 8899', experience: '2 years', source: 'LinkedIn', stageHistory: [{ stage: 'Applied', date: '01 Sep 2026' }, { stage: 'Screening', date: '02 Sep 2026' }, { stage: 'Rejected', date: '09 Sep 2026' }] },
];

export const createInitialInterviews = () => [
    { id: 'ITV-01', candidateId: 'CAN-1003', candidateName: 'Pham Ngoc Lan', role: 'Backend Engineer', date: '2026-09-28', time: '10:00', duration: 60, mode: 'Google Meet', interviewer: 'Tran Thi Mai', status: 'Scheduled' },
    { id: 'ITV-02', candidateId: 'CAN-1004', candidateName: 'Hoang Minh Khanh', role: 'People Partner', date: '2026-09-29', time: '14:00', duration: 45, mode: 'On-site', interviewer: 'Nguyen Quynh Anh', status: 'Scheduled' },
    { id: 'ITV-03', candidateId: 'CAN-1005', candidateName: 'Do Thanh Tung', role: 'Data Analyst', date: '2026-09-24', time: '09:30', duration: 60, mode: 'Google Meet', interviewer: 'Pham Minh Duc', status: 'Completed' },
];

export const createInitialGoals = () => [
    { id: 'GOAL-01', title: 'Improve customer onboarding completion', owner: 'Nguyen Van An', department: 'Engineering', progress: 82, due: '2026-10-31', status: 'On Track', priority: 'High', metric: 'Completion rate', target: '95%' },
    { id: 'GOAL-02', title: 'Launch the new design system', owner: 'Le Hoang Nam', department: 'Product & Design', progress: 64, due: '2026-11-15', status: 'On Track', priority: 'High', metric: 'Component coverage', target: '100%' },
    { id: 'GOAL-03', title: 'Standardize monthly reporting', owner: 'Bui Kim Lan', department: 'Finance', progress: 38, due: '2026-11-20', status: 'At Risk', priority: 'Medium', metric: 'Report accuracy', target: '99%' },
    { id: 'GOAL-04', title: 'Build manager enablement program', owner: 'Vu Thanh Ha', department: 'People & Culture', progress: 91, due: '2026-09-30', status: 'On Track', priority: 'Medium', metric: 'Manager participation', target: '90%' },
    { id: 'GOAL-05', title: 'Reduce time to hire by 20%', owner: 'Pham Minh Duc', department: 'Executive', progress: 52, due: '2026-12-31', status: 'At Risk', priority: 'High', metric: 'Time to hire', target: '28 days' },
    { id: 'GOAL-06', title: 'Raise API test coverage to 85%', owner: 'Tran Thi Mai', department: 'Engineering', progress: 73, due: '2026-12-15', status: 'On Track', priority: 'Medium', metric: 'Test coverage', target: '85%' },
];

export const createInitialKpis = () => [
    { id: 'KPI-01', name: 'Attendance reliability', owner: 'Nguyen Van An', department: 'Engineering', current: 98, target: 95, unit: '%', trend: 2.1, status: 'On Track' },
    { id: 'KPI-02', name: 'Project delivery on time', owner: 'Le Hoang Nam', department: 'Product & Design', current: 86, target: 90, unit: '%', trend: -1.4, status: 'At Risk' },
    { id: 'KPI-03', name: 'Payroll accuracy', owner: 'Bui Kim Lan', department: 'Finance', current: 99, target: 99, unit: '%', trend: 0.4, status: 'On Track' },
    { id: 'KPI-04', name: 'Time to fill positions', owner: 'Pham Minh Duc', department: 'Executive', current: 34, target: 28, unit: ' days', trend: -3.2, status: 'At Risk' },
    { id: 'KPI-05', name: 'Training completion', owner: 'Vu Thanh Ha', department: 'People & Culture', current: 92, target: 90, unit: '%', trend: 5.6, status: 'On Track' },
];

export const createInitialReviews = () => [
    { id: 'REV-01', employee: 'Nguyen Van An', employeeId: 'EMP-00124', cycle: 'Mid-year review 2026', reviewer: 'Tran Thi Mai', score: 4.6, status: 'Completed', date: '2026-09-18', strengths: 'Consistently delivers reliable work and unblocks the team.', improvements: 'Delegate more context when handing over tasks.' },
    { id: 'REV-02', employee: 'Nguyen Quynh Anh', employeeId: 'EMP-00127', cycle: 'Mid-year review 2026', reviewer: 'Pham Minh Duc', score: 4.8, status: 'Completed', date: '2026-09-12', strengths: 'Strong product judgement and stakeholder communication.', improvements: 'Continue building discovery practices.' },
    { id: 'REV-03', employee: 'Le Hoang Nam', employeeId: 'EMP-00126', cycle: 'Mid-year review 2026', reviewer: 'Nguyen Quynh Anh', score: 0, status: 'Pending', date: '2026-09-30', strengths: '', improvements: '' },
    { id: 'REV-04', employee: 'Vu Thanh Ha', employeeId: 'EMP-00129', cycle: 'Mid-year review 2026', reviewer: 'Nguyen Quynh Anh', score: 4.4, status: 'Completed', date: '2026-09-10', strengths: 'Great candidate experience ownership.', improvements: 'Automate reporting tasks.' },
    { id: 'REV-05', employee: 'Bui Kim Lan', employeeId: 'EMP-00131', cycle: 'Mid-year review 2026', reviewer: 'Pham Minh Duc', score: 0, status: 'Pending', date: '2026-09-29', strengths: '', improvements: '' },
];

export const createInitialFeedback = () => [
    { id: 'FB-01', tone: 'quote', text: 'Great collaboration across the engineering team. Keep sharing context early in cross-functional work.', author: 'Manager feedback', subject: 'Nguyen Van An' },
    { id: 'FB-02', tone: 'idea', text: 'Focus next cycle on creating more reusable patterns for the product team.', author: 'Development note', subject: 'Product & Design' },
    { id: 'FB-03', tone: 'quote', text: 'Reliable delivery on payroll month and clear escalation when numbers look unusual.', author: 'Peer feedback', subject: 'Bui Kim Lan' },
    { id: 'FB-04', tone: 'idea', text: 'Schedule design critiques earlier so engineering can plan component work in advance.', author: 'Employee feedback', subject: 'Le Hoang Nam' },
];

export const createInitialNotifications = () => [
    { id: 'NOT-01', title: 'Leave request pending', detail: 'Le Hoang Nam requested 3 days of annual leave.', date: '12 min ago', group: 'Today', unread: true, icon: 'fas fa-calendar-clock', tone: 'warning', link: '/leave-management' },
    { id: 'NOT-02', title: 'New employee joined', detail: 'Vu Thanh Ha joined People & Culture.', date: '2 hours ago', group: 'Today', unread: true, icon: 'fas fa-user-plus', tone: 'success', link: '/people/directory' },
    { id: 'NOT-03', title: 'Performance review available', detail: 'The mid-year review cycle is now open.', date: 'Yesterday', group: 'Yesterday', unread: true, icon: 'fas fa-chart-line', tone: 'info', link: '/performance' },
    { id: 'NOT-04', title: 'Document expiring soon', detail: 'One identity document expires in 21 days.', date: 'Yesterday', group: 'Yesterday', unread: false, icon: 'fas fa-file-excel', tone: 'primary', link: '/people/directory' },
    { id: 'NOT-05', title: 'Payroll processed', detail: 'September payroll has been processed successfully.', date: '2 days ago', group: 'Earlier', unread: false, icon: 'fas fa-money-bill-transfer', tone: 'success', link: '/salary' },
];

/** Monthly headcount used by the dashboard growth chart. */
export const createEmployeeGrowth = () => [
    { month: 'Mar 26', total: 168, hires: 6, exits: 2 },
    { month: 'Apr 26', total: 172, hires: 5, exits: 1 },
    { month: 'May 26', total: 178, hires: 7, exits: 1 },
    { month: 'Jun 26', total: 184, hires: 8, exits: 2 },
    { month: 'Jul 26', total: 191, hires: 9, exits: 2 },
    { month: 'Aug 26', total: 197, hires: 8, exits: 2 },
    { month: 'Sep 26', total: 204, hires: 9, exits: 2 },
];
