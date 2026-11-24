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

    // benefits
    async getBenefits() {
        return request('/benefits');
    },
    async createBenefit(payload) {
        return request('/benefits', { method: 'POST', body: JSON.stringify(payload || {}) });
    },

    // leave policies
    async getLeavePolicies() {
        return request('/leave-policies');
    },
    async createLeavePolicy(payload) {
        return request('/leave-policies', { method: 'POST', body: JSON.stringify(payload || {}) });
    },

    // shifts
    async getShiftSchedules() {
        return request('/shifts');
    },
    async createShiftSchedule(payload) {
        return request('/shifts', { method: 'POST', body: JSON.stringify(payload || {}) });
    },

    // onboarding
    async getOnboardingTasks(filters = {}) {
        const { page, pageSize } = filters || {};
        return request(`/onboarding${qs({ page, pageSize })}`);
    },
    async createOnboardingTask(payload) {
        return request('/onboarding', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateOnboardingStatus(id, status) {
        return request(`/onboarding/${encode(id)}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
    },

    // overtime
    async getOvertimeRequests(filters = {}) {
        const { search = '', status = '', employeeId = '', page, pageSize } = filters || {};
        return request(`/overtime${qs({ search, status, employeeId, page, pageSize })}`);
    },
    async getOvertimeSummary() {
        return request('/overtime/summary');
    },
    async createOvertimeRequest(payload) {
        return request('/overtime', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateOvertimeStatus(id, status, approver) {
        return request(`/overtime/${encode(id)}/status`, { method: 'PUT', body: JSON.stringify({ status, approver }) });
    },

    // hr requests
    async getHrRequests(filters = {}) {
        const { search = '', status = '', category = '', employeeId = '', page, pageSize } = filters || {};
        return request(`/hr-requests${qs({ search, status, category, employeeId, page, pageSize })}`);
    },
    async createHrRequest(payload) {
        return request('/hr-requests', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateHrRequestStatus(id, status) {
        return request(`/hr-requests/${encode(id)}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
    },

    // payroll runs
    async getPayrollRuns(filters = {}) {
        const { search = '', status = '', page, pageSize } = filters || {};
        return request(`/payroll-runs${qs({ search, status, page, pageSize })}`);
    },
    async createPayrollRun(payload) {
        return request('/payroll-runs', { method: 'POST', body: JSON.stringify(payload || {}) });
    },

    // salary categories
    async getSalaryCategories(filters = {}) {
        const { search = '', type = '', page, pageSize } = filters || {};
        return request(`/salary-categories${qs({ search, type, page, pageSize })}`);
    },
    async createSalaryCategory(payload) {
        return request('/salary-categories', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateSalaryCategory(id, payload) {
        return request(`/salary-categories/${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteSalaryCategory(id) {
        return request(`/salary-categories/${encode(id)}`, { method: 'DELETE' });
    },

    // fixed salaries
    async getFixedSalary(filters = {}) {
        const { search = '', employeeId = '', categoryId = '', page, pageSize } = filters || {};
        return request(`/fixed-salaries${qs({ search, employeeId, categoryId, page, pageSize })}`);
    },
    async createFixedSalary(payload) {
        return request('/fixed-salaries', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateFixedSalary(id, payload) {
        return request(`/fixed-salaries/${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteFixedSalary(id) {
        return request(`/fixed-salaries/${encode(id)}`, { method: 'DELETE' });
    },

    // monthly salaries
    async getMonthlySalary(filters = {}) {
        const { search = '', employeeId = '', categoryId = '', month = '', page, pageSize } = filters || {};
        return request(`/monthly-salaries${qs({ search, employeeId, categoryId, month, page, pageSize })}`);
    },
    async createMonthlySalary(payload) {
        return request('/monthly-salaries', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateMonthlySalary(id, payload) {
        return request(`/monthly-salaries/${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteMonthlySalary(id) {
        return request(`/monthly-salaries/${encode(id)}`, { method: 'DELETE' });
    },

    // salary tables
    async getSalaryTables(filters = {}) {
        const { page, pageSize } = filters || {};
        return request(`/salary-tables${qs({ page, pageSize })}`);
    },
    async getSalaryTableById(id) {
        return request(`/salary-tables/${encode(id)}`);
    },
    async createSalaryTable(payload) {
        return request('/salary-tables', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateSalaryTable(id, payload) {
        return request(`/salary-tables/${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteSalaryTable(id) {
        return request(`/salary-tables/${encode(id)}`, { method: 'DELETE' });
    },

    // salary formulas
    async getSalaryFormulas(filters = {}) {
        const { page, pageSize } = filters || {};
        return request(`/salary-formulas${qs({ page, pageSize })}`);
    },
    async createSalaryFormula(payload) {
        return request('/salary-formulas', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateSalaryFormula(id, payload) {
        return request(`/salary-formulas/${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteSalaryFormula(id) {
        return request(`/salary-formulas/${encode(id)}`, { method: 'DELETE' });
    },
};

