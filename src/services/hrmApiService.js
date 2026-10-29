const BASE = 'http://localhost:2003/api/hrm';

const getToken = () => (typeof localStorage !== 'undefined' ? localStorage.getItem('authorizationData') || '' : '');

const request = async (path, options = {}) => {
    const token = getToken();
    const res = await fetch(`${BASE}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.headers || {}),
        },
    });
    let data = null;
    try {
        data = await res.json();
    } catch (error) {
        data = null;
    }
    if (!res.ok) throw new Error((data && data.message) || 'REQUEST_FAILED');
    return (data && (data.result ?? data)) ?? null;
};

const qs = (params = {}) => {
    const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
    if (!entries.length) return '';
    return `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()}`;
};

const encode = (value) => encodeURIComponent(String(value ?? ''));

export const hrmApiService = {
    // metadata
    async getFilterOptions() {
        return request('/filter-options');
    },

    // employee
    async getEmployeeDirectory(filters = {}) {
        const { search = '', department = '', status = '', position = '', employmentType = '', location = '', sort = '', sortDirection = '', page, pageSize } = filters || {};
        return request(`/employees${qs({ search, department, status, position, employmentType, location, sort, sortDirection, page, pageSize })}`);
    },
    async getEmployeeSummary() {
        return request('/employees/summary');
    },
    async getEmployeeById(id) {
        return request(`/employees/${encode(id)}`);
    },
    async createEmployee(payload) {
        return request('/employees', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateEmployee(id, payload) {
        return request(`/employees/${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteEmployee(id) {
        return request(`/employees/${encode(id)}`, { method: 'DELETE' });
    },
    async isEmployeeIdAvailable(id) {
        return request(`/employees/check-id${qs({ id })}`);
    },

    // organization
    async getOrganizationOverview() {
        return request('/organization/overview');
    },
    async getDepartmentDetail(name) {
        return request(`/organization/departments/${encode(name)}`);
    },
    async getOrganizationChart() {
        return request('/organization/chart');
    },

    // attendance
    async getAttendanceRecords(filters = {}) {
        const { date = '', department = '', employeeId = '', status = '', sort = '', sortDirection = '', page, pageSize } = filters || {};
        return request(`/attendance${qs({ date, department, employeeId, status, sort, sortDirection, page, pageSize })}`);
    },
    async getAttendanceSummary() {
        return request('/attendance/summary');
    },
    async getAttendanceCalendar(month = '2026-09', department = '') {
        return request(`/attendance/calendar${qs({ month, department })}`);
    },
    async checkIn(employeeId) {
        return request('/attendance/check-in', { method: 'POST', body: JSON.stringify({ employeeId }) });
    },
    async checkOut(employeeId) {
        return request('/attendance/check-out', { method: 'POST', body: JSON.stringify({ employeeId }) });
    },

    // leave
    async getLeaveRequests(filters = {}) {
        const { status = '', employeeId = '', type = '', search = '', sort = '', sortDirection = '', page, pageSize } = filters || {};
        return request(`/leave/requests${qs({ status, employeeId, type, search, sort, sortDirection, page, pageSize })}`);
    },
    async getLeaveSummary() {
        return request('/leave/summary');
    },
    async getLeaveBalances(employeeId) {
        return request(`/leave/balances${qs({ employeeId })}`);
    },
    async getLeaveById(id) {
        return request(`/leave/requests/${encode(id)}`);
    },
    async createLeaveRequest(payload) {
        return request('/leave/requests', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateLeaveStatus(id, status, approver) {
        return request(`/leave/requests/${encode(id)}/status`, { method: 'PUT', body: JSON.stringify({ status, approver }) });
    },

    // recruitment
    async getRecruitmentOverview() {
        return request('/recruitment/overview');
    },
    async getCandidateById(id) {
        return request(`/recruitment/candidates/${encode(id)}`);
    },
    async updateCandidateStage(id, stage) {
        return request(`/recruitment/candidates/${encode(id)}/stage`, { method: 'PUT', body: JSON.stringify({ stage }) });
    },
    async scheduleInterview(payload) {
        return request('/recruitment/interviews', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async createPosition(payload) {
        return request('/recruitment/positions', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async getRecruitmentSummary() {
        return request('/recruitment/summary');
    },

    // performance
    async getPerformanceOverview() {
        return request('/performance/overview');
    },
    async createGoal(payload) {
        return request('/performance/goals', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateGoalProgress(id, progress) {
        return request(`/performance/goals/${encode(id)}/progress`, { method: 'PUT', body: JSON.stringify({ progress }) });
    },
    async getReviewById(id) {
        return request(`/performance/reviews/${encode(id)}`);
    },

    // documents
    async addEmployeeDocument(employeeId, payload) {
        return request(`/employees/${encode(employeeId)}/documents`, { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async removeEmployeeDocument(employeeId, documentId) {
        if (documentId === undefined) {
            documentId = employeeId;
            employeeId = null;
        }
        if (employeeId) {
            return request(`/employees/${encode(employeeId)}/documents/${encode(documentId)}`, { method: 'DELETE' });
        }
        return request(`/employees/documents/${encode(documentId)}`, { method: 'DELETE' });
    },

    // notifications
    async getNotifications() {
        return request('/notifications');
    },
    async getUnreadNotificationCount() {
        return request('/notifications/unread-count');
    },
    async markNotificationRead(id) {
        return request(`/notifications/${encode(id)}/read`, { method: 'PUT' });
    },
    async markAllNotificationsRead() {
        return request('/notifications/read-all', { method: 'PUT' });
    },

    // dashboard / reports
    async getDashboardOverview() {
        return request('/dashboard/overview');
    },
    async getReportsOverview() {
        return request('/reports/overview');
    },
};

