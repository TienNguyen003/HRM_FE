import {
    DEPARTMENTS,
    LOCATIONS,
    EMPLOYMENT_TYPES,
    EMPLOYEE_STATUSES,
    ATTENDANCE_STATUSES,
    LEAVE_TYPES,
    LEAVE_STATUSES,
    RECRUITMENT_STAGES,
    GOAL_PRIORITIES,
    createInitialEmployees,
    createInitialAttendance,
    createInitialDocuments,
    createInitialLeaveRequests,
    createInitialLeaveBalances,
    createInitialActivity,
    createInitialPositions,
    createInitialCandidates,
    createInitialInterviews,
    createInitialGoals,
    createInitialKpis,
    createInitialReviews,
    createInitialFeedback,
    createInitialNotifications,
    createEmployeeGrowth,
} from './mockHrmStore';

const clone = (value) => JSON.parse(JSON.stringify(value));

/**
 * Simulates an API round-trip so the UI exercises real loading states.
 * `options.fail` can be used by tests to simulate an error response.
 */
const request = (value, { delay = 180, fail = false } = {}) =>
    new Promise((resolve, reject) => {
        setTimeout(() => {
            if (fail) {
                reject(new Error('MOCK_REQUEST_FAILED'));
                return;
            }
            resolve(clone(value));
        }, delay);
    });

const listOf = (collection) => (Array.isArray(collection) ? collection : []);

const unique = (collection) => [...new Set(listOf(collection))];

const includesText = (value, query) => String(value ?? '').toLowerCase().includes(String(query ?? '').trim().toLowerCase());

const matchesAny = (values, query) => listOf(values).some((value) => includesText(value, query));

/** Sorts a list by a field, keeping the original order for ties. */
const sortBy = (collection, field, direction = 'asc') => {
    if (!field) return listOf(collection);
    const factor = direction === 'desc' ? -1 : 1;
    return [...listOf(collection)].sort((left, right) => {
        const a = left?.[field];
        const b = right?.[field];
        if (typeof a === 'number' && typeof b === 'number') return (a - b) * factor;
        return String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true }) * factor;
    });
};

/** Applies pagination and returns the page slice plus navigation metadata. */
const paginate = (collection, { page = 1, pageSize = 10 } = {}) => {
    const safeSize = Math.max(1, Number(pageSize) || 10);
    const total = listOf(collection).length;
    const totalPages = Math.max(1, Math.ceil(total / safeSize));
    const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const start = (safePage - 1) * safeSize;
    return {
        items: listOf(collection).slice(start, start + safeSize),
        page: safePage,
        pageSize: safeSize,
        total,
        totalPages,
        from: total === 0 ? 0 : start + 1,
        to: Math.min(start + safeSize, total),
    };
};

const nextId = (collection, prefix, width = 5, start = 1) => {
    const highest = listOf(collection).reduce((max, item) => {
        const numeric = Number(String(item?.id || '').replace(/\D/g, ''));
        return Number.isFinite(numeric) && numeric > max ? numeric : max;
    }, start - 1);
    return `${prefix}-${String(highest + 1).padStart(width, '0')}`;
};

const initialsOf = (name = '') =>
    listOf(String(name).trim().split(/\s+/))
        .slice(0, 2)
        .map((part) => part[0] || '')
        .join('')
        .toUpperCase() || 'NA';

/** Formats an ISO date (YYYY-MM-DD) into the "25 Sep 2026" display style used across the app. */
const formatDisplayDate = (value) => {
    if (!value) return '';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export { clone, request, listOf, unique, includesText, matchesAny, sortBy, paginate, nextId, initialsOf, formatDisplayDate };

let employees = createInitialEmployees();

let candidates = createInitialCandidates();
let interviews = createInitialInterviews();
let goals = createInitialGoals();
let kpis = createInitialKpis();
let reviews = createInitialReviews();
let feedback = createInitialFeedback();
let notifications = createInitialNotifications();
let positions = createInitialPositions();
let attendanceRecords = createInitialAttendance(employees);
let documents = createInitialDocuments();
let leaveRequests = createInitialLeaveRequests();
let leaveBalances = createInitialLeaveBalances(employees);
let activityLog = createInitialActivity();

/** Restores every collection to its seeded state (used by tests and the demo reset action). */
export const resetMockHrmData = () => {
    employees = createInitialEmployees();
    attendanceRecords = createInitialAttendance(employees);
    documents = createInitialDocuments();
    leaveRequests = createInitialLeaveRequests();
    leaveBalances = createInitialLeaveBalances(employees);
    activityLog = createInitialActivity();
    candidates = createInitialCandidates();
    interviews = createInitialInterviews();
    positions = createInitialPositions();
    goals = createInitialGoals();
    kpis = createInitialKpis();
    reviews = createInitialReviews();
    feedback = createInitialFeedback();
    notifications = createInitialNotifications();
};


const matches = (value, query) => String(value || '').toLowerCase().includes(String(query || '').toLowerCase());

const findEmployeeIndex = (id) => employees.findIndex((employee) => employee.id === id);

const pushActivity = (employeeId, type, detail, icon, tone) => {
    activityLog = [{ id: `ACT-${activityLog.length + 1}`, employeeId, type, detail, date: 'Just now', icon, tone }, ...activityLog];
};

export const mockHrmService = {
    // ---------------------------------------------------------------- metadata
    async getFilterOptions() {
        return request({
            departments: DEPARTMENTS,
            locations: LOCATIONS,
            employmentTypes: EMPLOYMENT_TYPES,
            employeeStatuses: EMPLOYEE_STATUSES,
            attendanceStatuses: ATTENDANCE_STATUSES,
            leaveTypes: LEAVE_TYPES,
            leaveStatuses: LEAVE_STATUSES,
            recruitmentStages: RECRUITMENT_STAGES,
            goalPriorities: GOAL_PRIORITIES,
        });
    },

    // ----------------------------------------------------------------- employee
    async getEmployeeDirectory(filters = {}) {
        const { search = '', department = '', status = '', position = '', employmentType = '', location = '', sort = 'name', sortDirection = 'asc' } = filters;
        const filtered = employees.filter((employee) => {
            const matchesSearch = !search || [employee.name, employee.id, employee.email, employee.position, employee.phone].some((field) => matches(field, search));
            return matchesSearch
                && (!department || employee.department === department)
                && (!status || employee.status === status)
                && (!position || employee.position === position)
                && (!employmentType || employee.employmentType === employmentType)
                && (!location || employee.location === location);
        });
        const sorted = sortBy(filtered, sort, sortDirection);
        const page = paginate(sorted, { page: filters.page, pageSize: filters.pageSize });

        return request({
            ...page,
            allItems: sorted,
            departments: unique(employees.map((employee) => employee.department)),
            positions: unique(employees.map((employee) => employee.position)),
            locations: unique(employees.map((employee) => employee.location)),
            employmentTypes: unique(employees.map((employee) => employee.employmentType)),
        });
    },
    async getEmployeeSummary() {
        return request({
            total: employees.length,
            active: employees.filter((employee) => employee.status === 'Active').length,
            onLeave: employees.filter((employee) => employee.status === 'On Leave').length,
            inactive: employees.filter((employee) => employee.status === 'Inactive').length,
            departments: unique(employees.map((employee) => employee.department)).length,
        });
    },
    async getEmployeeById(id) {
        const employee = employees.find((item) => item.id === id);
        if (!employee) return request(null);
        return request({
            ...employee,
            attendance: attendanceRecords.filter((record) => record.employeeId === id),
            leave: leaveRequests.filter((item) => item.employeeId === id),
            balance: leaveBalances.find((item) => item.employeeId === id) || null,
            documents: documents.filter((document) => document.employeeId === id),
            activity: activityLog.filter((item) => item.employeeId === id),
            directReports: employees.filter((item) => item.manager === employee.name).map((item) => item.id),
        });
    },
    async createEmployee(payload) {
        // A user-supplied ID is honoured when it is valid and free; otherwise one is generated.
        const requestedId = String(payload.employeeId || '').trim().toUpperCase();
        const useRequestedId = /^EMP-\d{5}$/.test(requestedId) && !employees.some((employee) => employee.id.toUpperCase() === requestedId);
        const employee = {
            id: useRequestedId ? requestedId : nextId(employees, 'EMP', 5, 132),
            initials: initialsOf(`${payload.firstName || ''} ${payload.lastName || ''}`),
            name: `${payload.firstName || ''} ${payload.lastName || ''}`.trim(),
            position: payload.position || 'Team Member',
            department: payload.department || 'Unassigned',
            manager: payload.manager || 'Not assigned',
            employmentType: payload.employmentType || 'Full-time',
            status: payload.status || 'Active',
            joinedDate: payload.joiningDate ? formatDisplayDate(payload.joiningDate) : formatDisplayDate('2026-09-25'),
            joinedDateIso: payload.joiningDate || '2026-09-25',
            email: payload.email || '',
            phone: payload.phone || '',
            dateOfBirth: payload.dateOfBirth || '',
            address: payload.address || '',
            emergencyContact: payload.emergencyContact || { name: '', relation: 'Family', phone: '' },
            location: payload.location || 'Ho Chi Minh City',
            attendanceRate: 0,
            leaveBalance: 20,
            goals: 0,
        };
        employees = [...employees, employee];
        attendanceRecords = [...createInitialAttendance([employee]), ...attendanceRecords];
        leaveBalances = [...leaveBalances, { id: employee.id, employeeId: employee.id, employeeName: employee.name, department: employee.department, annual: { total: 20, used: 0, pending: 0 }, sick: { total: 12, used: 0, pending: 0 }, unpaid: { total: 0, used: 0, pending: 0 } }];
        pushActivity(employee.id, 'Employee created', `${employee.name} was added to ${employee.department}.`, 'fas fa-user-plus', 'success');
        return request(employee, { delay: 260 });
    },
    async updateEmployee(id, payload) {
        const index = findEmployeeIndex(id);
        if (index < 0) return request(null);
        employees[index] = { ...employees[index], ...payload };
        pushActivity(id, 'Profile updated', `${employees[index].name}'s profile was updated.`, 'fas fa-user-pen', 'info');
        return request(employees[index], { delay: 220 });
    },
    async deleteEmployee(id) {
        const employee = employees.find((item) => item.id === id);
        if (!employee) return request(null);
        employees = employees.filter((item) => item.id !== id);
        attendanceRecords = attendanceRecords.filter((record) => record.employeeId !== id);
        documents = documents.filter((document) => document.employeeId !== id);
        leaveRequests = leaveRequests.filter((item) => item.employeeId !== id);
        leaveBalances = leaveBalances.filter((balance) => balance.employeeId !== id);
        return request(employee, { delay: 220 });
    },
    async isEmployeeIdAvailable(id) {
        if (!id) return request(true);
        return request(!employees.some((employee) => employee.id.toLowerCase() === String(id).toLowerCase()));
    },
    // ------------------------------------------------------------ organization
    async getOrganizationOverview() {
        const byDepartment = unique(employees.map((employee) => employee.department)).map((name) => {
            const members = employees.filter((employee) => employee.department === name);
            const lead = members.find((member) => employees.filter((item) => item.manager === member.name).length > 0) || members[0];
            return {
                name,
                manager: lead?.name || 'Not assigned',
                managerPosition: lead?.position || '',
                managerId: lead?.id || null,
                headcount: members.length,
                locations: unique(members.map((member) => member.location)),
                members: members.map((member) => ({ id: member.id, name: member.name, position: member.position, status: member.status, initials: member.initials })),
            };
        });
        return request({ departments: byDepartment, total: employees.length, locations: unique(employees.map((employee) => employee.location)) });
    },
    /**
     * Full department record: leadership, roster, distribution and related
     * attendance/leave context. Kept behind the service so the UI never
     * reaches into the store directly.
     */
    async getDepartmentDetail(name) {
        const department = String(name || '').trim();
        if (!department) return request(null);
        const members = employees.filter((employee) => employee.department === department);
        if (members.length === 0) return request(null);

        const memberIds = new Set(members.map((member) => member.id));
        const lead = members.find((member) => employees.filter((item) => item.manager === member.name).length > 0) || members[0];
        const countBy = (collection, key) => listOf(collection).reduce((acc, item) => ({ ...acc, [item[key]]: (acc[item[key]] || 0) + 1 }), {});

        const today = '2026-09-25';
        const todayRecords = attendanceRecords.filter((record) => memberIds.has(record.employeeId) && record.date === today);
        const departmentLeave = leaveRequests.filter((request) => memberIds.has(request.employeeId));

        return request({
            name: department,
            manager: lead
                ? { id: lead.id, name: lead.name, position: lead.position, email: lead.email, phone: lead.phone, initials: lead.initials, status: lead.status, joiningDate: lead.joiningDate }
                : null,
            headcount: members.length,
            locations: unique(members.map((member) => member.location)),
            positions: Object.entries(countBy(members, 'position')).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
            employmentTypes: Object.entries(countBy(members, 'employmentType')).map(([label, value]) => ({ label, value })),
            statuses: Object.entries(countBy(members, 'status')).map(([label, value]) => ({ label, value })),
            averageTenureYears: Number((members.reduce((sum, member) => {
                const joined = new Date(member.joiningDate).getTime();
                return Number.isFinite(joined) ? sum + (Date.now() - joined) / (1000 * 60 * 60 * 24 * 365) : sum;
            }, 0) / members.length).toFixed(1)),
            attendanceToday: {
                present: todayRecords.filter((record) => record.status === 'Present').length,
                late: todayRecords.filter((record) => record.status === 'Late').length,
                remote: todayRecords.filter((record) => record.status === 'Working From Home').length,
                onLeave: todayRecords.filter((record) => record.status === 'On Leave').length,
                absent: todayRecords.filter((record) => record.status === 'Absent').length,
            },
            leavePending: departmentLeave.filter((request) => request.status === 'Pending').length,
            leaveApprovedDays: departmentLeave.filter((request) => request.status === 'Approved').reduce((sum, request) => sum + (Number(request.days) || 0), 0),
            members: members.map((member) => ({
                id: member.id,
                name: member.name,
                initials: member.initials,
                position: member.position,
                status: member.status,
                employmentType: member.employmentType,
                email: member.email,
                phone: member.phone,
                location: member.location,
                manager: member.manager,
                joiningDate: formatDisplayDate(member.joiningDate),
            })),
        });
    },
    async getOrganizationChart() {
        const root = employees.find((employee) => employee.manager === 'Board of Directors') || employees[0];
        const buildNode = (employee, visited = new Set()) => {
            if (!employee || visited.has(employee.id)) return null;
            const nextVisited = new Set(visited).add(employee.id);
            return {
                id: employee.id,
                name: employee.name,
                position: employee.position,
                department: employee.department,
                manager: employee.manager,
                initials: employee.initials,
                reports: employees.filter((item) => item.manager === employee.name)
                    .map((report) => buildNode(report, nextVisited))
                    .filter(Boolean),
            };
        };
        return request({ root: root ? buildNode(root) : null, total: employees.length });
    },
    // -------------------------------------------------------------- attendance
    async getAttendanceRecords(filters = {}) {
        const { date = '', department = '', employeeId = '', status = '' } = filters;
        const filtered = attendanceRecords.filter((record) => {
            return (!date || record.date === date)
                && (!department || record.department === department)
                && (!employeeId || record.employeeId === employeeId)
                && (!status || record.status === status);
        });
        const sorted = sortBy(filtered, filters.sort, filters.sortDirection);
        return request({ ...paginate(sorted, { page: filters.page, pageSize: filters.pageSize }), allItems: sorted });
    },
    async getAttendanceSummary() {
        const today = '2026-09-25';
        const todayRecords = attendanceRecords.filter((record) => record.date === today);
        const weekdayRecords = attendanceRecords.filter((record) => !['Sat', 'Sun'].includes(record.weekday));
        const countBy = (collection) => listOf(collection).reduce((acc, record) => ({ ...acc, [record.status]: (acc[record.status] || 0) + 1 }), {});
        return request({
            date: today,
            present: todayRecords.filter((record) => record.status === 'Present').length,
            late: todayRecords.filter((record) => record.status === 'Late').length,
            absent: todayRecords.filter((record) => record.status === 'Absent').length,
            onLeave: todayRecords.filter((record) => record.status === 'On Leave').length,
            remote: todayRecords.filter((record) => record.status === 'Working From Home').length,
            totalEmployees: employees.length,
            statusBreakdown: countBy(weekdayRecords),
            lateEmployees: attendanceRecords.filter((record) => record.status === 'Late').slice(0, 6),
            departmentBreakdown: unique(employees.map((employee) => employee.department)).map((name) => {
                const rows = attendanceRecords.filter((record) => record.department === name);
                const present = rows.filter((record) => record.status === 'Present' || record.status === 'Working From Home').length;
                return { name, total: rows.length, present, rate: rows.length ? Math.round((present / rows.length) * 100) : 0 };
            }),
        });
    },
    async getAttendanceCalendar(month = '2026-09', department = '') {
        const rows = attendanceRecords.filter((record) => (!department || record.department === department) && record.date.startsWith(month));
        const byDate = rows.reduce((acc, record) => {
            acc[record.date] = acc[record.date] || { present: 0, late: 0, absent: 0, onLeave: 0, remote: 0 };
            if (record.status === 'Present') acc[record.date].present += 1;
            if (record.status === 'Late') acc[record.date].late += 1;
            if (record.status === 'Absent') acc[record.date].absent += 1;
            if (record.status === 'On Leave') acc[record.date].onLeave += 1;
            if (record.status === 'Working From Home') acc[record.date].remote += 1;
            return acc;
        }, {});
        const [year, monthIndex] = month.split('-').map(Number);
        const daysInMonth = new Date(year, monthIndex, 0).getDate();
        const cells = Array.from({ length: daysInMonth }, (_, index) => {
            const date = `${month}-${String(index + 1).padStart(2, '0')}`;
            return { date, day: index + 1, ...(byDate[date] || { present: 0, late: 0, absent: 0, onLeave: 0, remote: 0 }) };
        });
        return request({ month, cells, weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] });
    },
    async checkIn(employeeId) {
        const employee = employees.find((item) => item.id === employeeId);
        if (!employee) return request(null);
        const now = new Date();
        const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const iso = now.toISOString().slice(0, 10);
        const record = { id: `ATT-${employeeId}-${iso}`, employeeId, employeeName: employee.name, department: employee.department, date: iso, dateLabel: formatDisplayDate(iso), weekday: now.toLocaleDateString('en-GB', { weekday: 'short' }), checkIn: stamp, checkOut: '--', hours: 'In progress', lateMinutes: 0, status: 'Present' };
        attendanceRecords = [record, ...attendanceRecords.filter((item) => item.id !== record.id)];
        return request(record);
    },
    async checkOut(employeeId) {
        const record = attendanceRecords.find((item) => item.employeeId === employeeId && item.checkOut === '--');
        if (!record) return request(null);
        const now = new Date();
        record.checkOut = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        record.hours = 'Recorded';
        return request(record);
    },

    // ------------------------------------------------------------------ leave
    async getLeaveRequests(filters = {}) {
        const { status = '', employeeId = '', type = '', search = '' } = filters;
        const filtered = leaveRequests.filter((item) => {
            return (!status || item.status === status)
                && (!employeeId || item.employeeId === employeeId)
                && (!type || item.type === type)
                && (!search || [item.employeeName, item.id, item.reason].some((field) => matches(field, search)));
        });
        const sorted = sortBy(filtered, filters.sort, filters.sortDirection);
        return request({ ...paginate(sorted, { page: filters.page, pageSize: filters.pageSize }), allItems: sorted });
    },
    async getLeaveSummary() {
        return request({
            pending: leaveRequests.filter((item) => item.status === 'Pending').length,
            approved: leaveRequests.filter((item) => item.status === 'Approved').length,
            rejected: leaveRequests.filter((item) => item.status === 'Rejected').length,
            cancelled: leaveRequests.filter((item) => item.status === 'Cancelled').length,
            onLeaveToday: leaveRequests.filter((item) => item.status === 'Approved' && item.start <= '2026-09-25' && item.end >= '2026-09-25').length,
            byType: listOf(LEAVE_TYPES).map((type) => ({ name: type, value: leaveRequests.filter((item) => item.type === type).length })).filter((item) => item.value > 0),
        });
    },
    async getLeaveBalances(employeeId = '') {
        return request(employeeId ? leaveBalances.filter((item) => item.employeeId === employeeId) : leaveBalances);
    },
    async getLeaveById(id) {
        const item = leaveRequests.find((entry) => entry.id === id);
        if (!item) return request(null);
        return request({
            ...item,
            timeline: [
                { label: 'Employee submitted request', date: item.submitted, state: 'done' },
                { label: 'Manager review', date: item.status === 'Pending' ? 'Awaiting decision' : item.approver, state: item.status === 'Pending' ? 'current' : 'done' },
                { label: item.status === 'Pending' ? 'Final decision' : item.status, date: item.status === 'Pending' ? '--' : item.approver, state: item.status === 'Pending' ? 'upcoming' : 'done' },
            ],
        });
    },
    async createLeaveRequest(payload) {
        const employee = employees.find((item) => item.id === payload.employeeId);
        if (!employee) return request(null);
        const item = {
            id: nextId(leaveRequests, 'LV', 3, 1),
            employeeId: employee.id,
            employeeName: employee.name,
            type: payload.type || 'Annual Leave',
            start: payload.start,
            end: payload.end,
            days: Number(payload.days) || 1,
            status: 'Pending',
            approver: employee.manager,
            submitted: new Date().toISOString().slice(0, 10),
            reason: payload.reason || '',
        };
        leaveRequests = [item, ...leaveRequests];
        const balance = leaveBalances.find((entry) => entry.employeeId === employee.id);
        if (balance) {
            const bucket = item.type === 'Sick Leave' ? 'sick' : item.type === 'Unpaid Leave' ? 'unpaid' : 'annual';
            balance[bucket].pending += item.days;
        }
        pushActivity(employee.id, 'Leave requested', `${item.days} day(s) of ${item.type} requested.`, 'fas fa-calendar-plus', 'info');
        return request(item, { delay: 260 });
    },
    async updateLeaveStatus(id, status, approver) {
        const index = leaveRequests.findIndex((item) => item.id === id);
        if (index < 0) return request(null);
        if (!LEAVE_STATUSES.includes(status)) return request(null);
        const previous = leaveRequests[index];
        leaveRequests[index] = { ...previous, status, approver: approver || previous.approver };
        const balance = leaveBalances.find((entry) => entry.employeeId === previous.employeeId);
        if (balance) {
            const bucket = previous.type === 'Sick Leave' ? 'sick' : previous.type === 'Unpaid Leave' ? 'unpaid' : 'annual';
            balance[bucket].pending = Math.max(0, balance[bucket].pending - previous.days);
            if (status === 'Approved') balance[bucket].used += previous.days;
        }
        pushActivity(previous.employeeId, `Leave ${status.toLowerCase()}`, `${previous.days} day(s) of ${previous.type} was ${status.toLowerCase()}.`, 'fas fa-calendar-check', status === 'Approved' ? 'success' : 'danger');
        return request(leaveRequests[index], { delay: 240 });
    },

    // ------------------------------------------------------------- recruitment
    async getRecruitmentOverview() { return request({ candidates, positions }); },
    async getCandidateById(id) {
        const candidate = candidates.find((item) => item.id === id);
        if (!candidate) return request(null);
        return request({ ...candidate, interviews: interviews.filter((item) => item.candidateId === id) });
    },
    async updateCandidateStage(id, stage) {
        const candidate = candidates.find((item) => item.id === id);
        if (!candidate) return request(null);
        if (!RECRUITMENT_STAGES.includes(stage)) return request(null);
        candidate.stage = stage;
        candidate.stageHistory = [...(candidate.stageHistory || []), { stage, date: new Date().toISOString().slice(0, 10) }];
        return request(candidate, { delay: 220 });
    },
    async scheduleInterview(payload) {
        const candidate = candidates.find((item) => item.id === payload.candidateId);
        if (!candidate) return request(null);
        const interview = {
            id: nextId(interviews, 'ITV', 2, 1),
            candidateId: candidate.id,
            candidateName: candidate.name,
            role: candidate.role,
            date: payload.date,
            time: payload.time || '10:00',
            duration: Number(payload.duration) || 60,
            mode: payload.mode || 'Google Meet',
            interviewer: payload.interviewer || 'Unassigned',
            status: 'Scheduled',
        };
        interviews = [interview, ...interviews];
        return request(interview, { delay: 240 });
    },
    async createPosition(payload) {
        const position = {
            id: nextId(positions, 'POS', 2, 1),
            title: payload.title,
            department: payload.department,
            location: payload.location || 'Ho Chi Minh City',
            type: payload.type || 'Full-time',
            status: 'Open',
            candidates: 0,
            created: '25 Sep 2026',
            openings: Number(payload.openings) || 1,
            description: payload.description || '',
        };
        positions = [position, ...positions];
        return request(position, { delay: 260 });
    },
    async getRecruitmentSummary() {
        return request({
            openPositions: positions.filter((item) => item.status === 'Open').length,
            totalCandidates: candidates.length,
            interviewing: candidates.filter((item) => item.stage === 'Interview').length,
            offers: candidates.filter((item) => item.stage === 'Offer').length,
            hired: candidates.filter((item) => item.stage === 'Hired').length,
            pipeline: listOf(RECRUITMENT_STAGES).map((stage) => ({ name: stage, value: candidates.filter((item) => item.stage === stage).length })),
            interviews: interviews.slice(0, 5),
        });
    },
    // ------------------------------------------------------------- performance
    async getPerformanceOverview() {
        return request({ goals, reviews, feedback, kpis, employees: employees.filter((employee) => employee.status === 'Active') });
    },
    async createGoal(payload) {
        const goal = {
            id: nextId(goals, 'GOAL', 2, 1),
            title: payload.title,
            owner: payload.owner,
            department: payload.department,
            progress: 0,
            due: payload.due ? formatDisplayDate(payload.due) : '31 Dec 2026',
            dueIso: payload.due || '2026-12-31',
            status: 'On Track',
            priority: payload.priority || 'Medium',
            metric: payload.metric || 'Progress',
            target: payload.target || '100%',
        };
        goals = [goal, ...goals];
        return request(goal, { delay: 260 });
    },
    async updateGoalProgress(id, progress) {
        const goal = goals.find((item) => item.id === id);
        if (!goal) return request(null);
        goal.progress = Math.min(100, Math.max(0, Number(progress) || 0));
        goal.status = goal.progress < 40 ? 'At Risk' : 'On Track';
        return request(goal, { delay: 200 });
    },
    async getReviewById(id) {
        return request(reviews.find((item) => item.id === id) || null);
    },

    // -------------------------------------------------------------- documents
    async addEmployeeDocument(employeeId, payload) {
        if (!employees.some((employee) => employee.id === employeeId)) return request(null);
        const document = {
            id: nextId(documents, 'DOC', 2, 1),
            employeeId,
            name: payload.name || 'Document.pdf',
            type: payload.type || 'Other',
            size: payload.size || '1.0 MB',
            updated: 'Just now',
            expires: payload.expires || null,
        };
        documents = [...documents, document];
        pushActivity(employeeId, 'Document uploaded', `${document.name} was added to the profile.`, 'fas fa-file-arrow-up', 'primary');
        return request(document, { delay: 220 });
    },
    async removeEmployeeDocument(employeeId, documentId) {
        if (documentId === undefined) {
            documentId = employeeId;
            employeeId = null;
        }
        const document = documents.find((item) => item.id === documentId && (!employeeId || item.employeeId === employeeId));
        if (!document) return request(null);
        documents = documents.filter((item) => item.id !== documentId);
        pushActivity(document.employeeId, 'Document removed', `${document.name} was removed from the profile.`, 'fas fa-file-circle-xmark', 'warning');
        return request(document, { delay: 200 });
    },

    // ----------------------------------------------------------- notifications
    async getNotifications() { return request(notifications); },
    async getUnreadNotificationCount() { return request(notifications.filter((item) => item.unread).length); },
    async markNotificationRead(id) {
        const notification = notifications.find((item) => item.id === id);
        if (!notification) return request(null);
        notification.unread = false;
        return request(notification);
    },
    async markAllNotificationsRead() {
        notifications = notifications.map((notification) => ({ ...notification, unread: false }));
        return request(notifications);
    },

    // -------------------------------------------------------------- dashboard
    async getDashboardOverview() {
        const today = '2026-09-25';
        const todayRecords = attendanceRecords.filter((record) => record.date === today);
        return request({
            metrics: {
                totalEmployees: employees.length,
                activeEmployees: employees.filter((employee) => employee.status === 'Active').length,
                newEmployees: employees.filter((employee) => (employee.joinedDateIso || '') >= '2026-09-01').length,
                onLeave: employees.filter((employee) => employee.status === 'On Leave').length,
                absentToday: todayRecords.filter((record) => record.status === 'Absent').length,
                openPositions: positions.filter((item) => item.status === 'Open').length,
                pendingRequests: leaveRequests.filter((item) => item.status === 'Pending').length,
                pendingReviews: reviews.filter((item) => item.status === 'Pending').length,
            },
            growth: createEmployeeGrowth(),
            departmentDistribution: unique(employees.map((employee) => employee.department)).map((name) => ({ name, value: employees.filter((employee) => employee.department === name).length })),
            attendanceBreakdown: listOf(ATTENDANCE_STATUSES).map((status) => ({ name: status, value: attendanceRecords.filter((record) => record.status === status).length })),
            leaveStats: listOf(LEAVE_STATUSES).map((status) => ({ name: status, value: leaveRequests.filter((item) => item.status === status).length })),
            hiringPipeline: listOf(RECRUITMENT_STAGES).map((stage) => ({ name: stage, value: candidates.filter((item) => item.stage === stage).length })),
            recentActivity: activityLog.slice(0, 6),
            upcomingLeave: leaveRequests.filter((item) => item.status === 'Pending' || item.status === 'Approved').slice(0, 5),
        });
    },
    // -------------------------------------------------------------- reports
    async getReportsOverview() {
        const locationDistribution = unique(employees.map((employee) => employee.location)).map((name) => ({
            name,
            value: employees.filter((employee) => employee.location === name).length,
        }));

        const employmentTypeDistribution = unique(employees.map((employee) => employee.employmentType)).map((name) => ({
            name,
            value: employees.filter((employee) => employee.employmentType === name).length,
        }));

        const statusDistribution = unique(employees.map((employee) => employee.status)).map((name) => ({
            name,
            value: employees.filter((employee) => employee.status === name).length,
        }));

        const goalStatusDistribution = unique(goals.map((goal) => goal.status)).map((name) => ({
            name,
            value: goals.filter((goal) => goal.status === name).length,
        }));

        const reviewStatusDistribution = unique(reviews.map((review) => review.status)).map((name) => ({
            name,
            value: reviews.filter((review) => review.status === name).length,
        }));

        const kpiStatusDistribution = unique(kpis.map((kpi) => kpi.status)).map((name) => ({
            name,
            value: kpis.filter((kpi) => kpi.status === name).length,
        }));

        const lateByDepartment = unique(employees.map((employee) => employee.department)).map((name) => ({
            name,
            value: attendanceRecords.filter((record) => {
                const employee = employees.find((item) => item.id === record.employeeId);
                return employee?.department === name && record.status === 'Late';
            }).length,
        }));

        return request({
            metrics: {
                totalEmployees: employees.length,
                activeEmployees: employees.filter((employee) => employee.status === 'Active').length,
                onLeave: employees.filter((employee) => employee.status === 'On Leave').length,
                inactive: employees.filter((employee) => employee.status === 'Inactive').length,
                openPositions: positions.filter((item) => item.status === 'Open').length,
                totalCandidates: candidates.length,
                hiredCandidates: candidates.filter((item) => item.stage === 'Hired').length,
                pendingLeave: leaveRequests.filter((item) => item.status === 'Pending').length,
                approvedLeaveDays: leaveRequests.filter((item) => item.status === 'Approved').reduce((sum, item) => sum + (Number(item.days) || 0), 0),
                pendingReviews: reviews.filter((item) => item.status === 'Pending').length,
                activeGoals: goals.filter((goal) => goal.status !== 'Completed').length,
                completedGoals: goals.filter((goal) => goal.status === 'Completed').length,
            },
            growth: createEmployeeGrowth(),
            departmentDistribution: unique(employees.map((employee) => employee.department)).map((name) => ({ name, value: employees.filter((employee) => employee.department === name).length })),
            locationDistribution,
            employmentTypeDistribution,
            statusDistribution,
            attendanceBreakdown: listOf(ATTENDANCE_STATUSES).map((status) => ({ name: status, value: attendanceRecords.filter((record) => record.status === status).length })),
            leaveStats: listOf(LEAVE_STATUSES).map((status) => ({ name: status, value: leaveRequests.filter((item) => item.status === status).length })),
            hiringPipeline: listOf(RECRUITMENT_STAGES).map((stage) => ({ name: stage, value: candidates.filter((item) => item.stage === stage).length })),
            goalStatusDistribution,
            reviewStatusDistribution,
            kpiStatusDistribution,
            lateByDepartment,
        });
    },

};

