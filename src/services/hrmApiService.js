import { apiFetch, apiUrl } from './apiClient';

/**
 * Standard HRM API response envelope. Success = HTTP 2xx + `code: 303` +
 * `result: <payload>`; callers must NOT hard-code `code === 0`.
 *
 * @typedef {Object} ApiResponse
 * @property {number} code
 * @property {string|null} message
 * @property {*} result
 */

/**
 * Flat create-position request body for `POST /api/hrm/recruitment/positions`.
 *
 * The backend expects a FLAT JSON object (no `position`/`data`/`payload` wrap,
 * no FormData, no query-string fields):
 * - `title` is required and must be non-blank (blank -> HTTP 400 `code=4000011`).
 * - optional fields are read when creating and fall back to server defaults.
 * - fields owned by the server (`id`, `status`, `candidates`, `created`,
 *   `postedDate`, `slug`, ...) are ignored / must not be sent.
 *
 * @typedef {Object} CreatePositionRequest
 * @property {string} title - required, non-blank (backend trims, blank -> 400/4000011)
 * @property {string} [department] - optional, default ""
 * @property {string} [location] - optional, default "Ho Chi Minh City"
 * @property {string} [type] - optional, default "Full-time"
 * @property {number} [openings] - optional positive integer, default 1
 * @property {string} [description] - optional, backend column max length 1000
 * @property {string} [deadline] - optional ISO date `YYYY-MM-DD`, default today + 30 days
 * @property {string} [salary] - optional free string, e.g. "25.000.000 - 35.000.000 VND"
 * @property {string} [experience] - optional free string, e.g. "2+ years"
 * @property {boolean} [published] - optional boolean, default true
 * @property {boolean} [featured] - optional boolean, default false
 * @property {string[]} [responsibilities] - optional string array, default []
 * @property {string[]} [requirements] - optional string array, default []
 * @property {string[]} [benefits] - optional string array, default []
 */

/**
 * Position returned right after creation (server-managed fields excluded).
 *
 * @typedef {Object} PositionResponse
 * @property {string} id - server generated, e.g. "POS-01"
 * @property {string} title
 * @property {string} department
 * @property {string} location
 * @property {string} type
 * @property {string} status - always "Open" on create
 * @property {number} candidates - always 0 on create
 * @property {string} created - ISO `yyyy-MM-dd`
 * @property {string} postedDate - ISO `yyyy-MM-dd`
 * @property {number} openings
 * @property {string} description
 * @property {string} slug - server generated from title
 * @property {boolean} published
 * @property {boolean} featured
 * @property {string} deadline
 * @property {string} salary
 * @property {string} experience
 * @property {string[]} responsibilities
 * @property {string[]} requirements
 * @property {string[]} benefits
 */

const BASE = 'http://localhost:2003/api/hrm';
// Salary endpoints exist on the legacy /api base with snake_case paths (not /api/hrm/kebab-case).
const SALARY_BASE = apiUrl('').replace(/\/$/, '');
// The salary API hard-codes 30 rows per page and ignores any pageSize query param.
export const SALARY_PAGE_SIZE = 30;
// `/api/hrm/*` endpoints honour page/pageSize (default page size is 10).
export const PAYROLL_PAGE_SIZE = 10;

/**
 * All errors (401 refresh, 403/404/400/500 toast + traceId logging) are handled
 * centrally in apiClient. Callers only decide whether to show a local message.
 */
const request = (path, options = {}, base = BASE) => apiFetch(`${base}${path}`, options);

/**
 * The employee endpoints report an unknown formula with code
 * `FORMULA_NOT_EXISTED` and HTTP 504. Some deployments only return one of the
 * two, so recognise either signal.
 */
export const isFormulaNotExistedError = (error) => {
    const code = String(error?.code ?? '').toUpperCase();
    const message = String(error?.message ?? '').toUpperCase();
    return code === 'FORMULA_NOT_EXISTED' || message.includes('FORMULA_NOT_EXISTED') || Number(error?.status) === 504;
};

const qs = (params = {}) => {
    const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
    if (!entries.length) return '';
    return `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()}`;
};

const encode = (value) => encodeURIComponent(String(value ?? ''));

/* -------------------------------------------------------------------------- */
/* Salary API — root /api, snake_case paths, pageNumber, { code, result, page } */
/* -------------------------------------------------------------------------- */

const requestSalary = async (path, options = {}) => {
    // `raw` keeps the legacy `{ code, result, page }` envelope intact.
    const { body } = await apiFetch(`${SALARY_BASE}${path}`, options, { raw: true });
    // Some legacy deployments still report failures as HTTP 200 with code 504.
    const code = body && Number(body.code);
    if (code && code !== 303) {
        const error = new Error(body.message || 'REQUEST_FAILED');
        error.status = code === 505 ? 403 : code === 504 ? 500 : 400;
        error.code = code;
        error.payload = body;
        throw error;
    }
    return body;
};

const salaryResult = async (path, options) => {
    const data = await requestSalary(path, options);
    return data && (data.result ?? data);
};

const salaryPageNumber = (filters) => Math.max(1, Number(filters?.pageNumber) || 1);
const salaryNumber = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

// Backend stores Vietnamese labels; the UI uses Fixed Salary / Monthly Salary.
const toUiSalaryType = (value) => {
    const raw = String(value || '');
    if (/cố định|c[\u0300-\u036f] dinh|fixed/i.test(raw)) return 'Fixed Salary';
    if (/tháng|thang|monthly/i.test(raw)) return 'Monthly Salary';
    return raw;
};
const toApiSalaryType = (value) => {
    if (value === 'Fixed Salary') return 'Lương cố định';
    if (value === 'Monthly Salary') return 'Lương theo tháng';
    return value || '';
};

const mapWageItem = (item) => {
    const employee = item?.employee || {};
    const category = item?.wageCategories || {};
    return {
        ...item,
        employeeId: employee.employeeCode || employee.id || '',
        employeeName: employee.name || '',
        image: employee.image || '',
        month: item.time || '',
        categoryId: category.id || '',
        categoryName: category.name || '',
        amount: salaryNumber(item.salary),
    };
};
const mapCategory = (item) => ({ ...item, salaryType: toUiSalaryType(item?.salaryType) });
const mapFormula = (item) => ({ ...item, expression: item?.salaryFormula || item?.expression || '' });
const mapPayrollRecord = (item) => {
    const employee = item?.employee || {};
    const bank = item?.bank || {};
    return {
        ...item,
        name: employee.name || `Bảng lương ${item?.time || ''}`.trim(),
        description: [item?.time, bank.nameBank].filter(Boolean).join(' · '),
        components: [],
    };
};

const normalizeSalaryList = (data, mapper) => {
    const info = (data && data.page) || {};
    const total = salaryNumber(info.totalItems);
    const currentPage = Math.max(1, salaryNumber(info.currentPage) || 1);
    const totalPages = salaryNumber(info.totalPages) || Math.max(1, Math.ceil(total / SALARY_PAGE_SIZE));
    return {
        items: (Array.isArray(data?.result) ? data.result : []).map(mapper),
        page: currentPage,
        totalPages,
        total,
        from: total === 0 ? 0 : (currentPage - 1) * SALARY_PAGE_SIZE + 1,
        to: Math.min(currentPage * SALARY_PAGE_SIZE, total),
        pageSize: SALARY_PAGE_SIZE,
    };
};

/* -------------------------------------------------------------------------- */
/* HRM payroll — /api/hrm/payroll-table, payroll-runs, payslips                */
/* -------------------------------------------------------------------------- */

const payrollNumber = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * The payroll-table and payslip endpoints share the same row contract. Values
 * are already computed by the backend — the client must not recalculate them.
 */
const mapPayrollRow = (row = {}) => ({
    ...row,
    employeeId: row.employeeId ?? '',
    employeeName: row.employeeName || '',
    basic: payrollNumber(row.basic),
    allowances: payrollNumber(row.allowances),
    overtime: payrollNumber(row.overtime),
    advance: payrollNumber(row.advance),
    unpaidLeave: payrollNumber(row.unpaidLeave),
    deductions: payrollNumber(row.deductions),
    net: payrollNumber(row.net),
    // Per-employee formula metadata (new backend contract). Missing values are
    // normalised so the UI can still render older payloads safely.
    formulaId: row.formulaId ?? null,
    formulaName: row.formulaName || '',
    formulaApplied: row.formulaApplied === undefined ? true : Boolean(row.formulaApplied),
    overtimeHours: payrollNumber(row.overtimeHours),
    leaveDays: payrollNumber(row.leaveDays),
    note: row.note || '',
    components: (Array.isArray(row.components) ? row.components : []).map((component) => ({
        ...component,
        name: component?.name || '',
        type: component?.type || '',
        amount: payrollNumber(component?.amount),
    })),
    payslipId: row.payslipId || row.id || '',
    payslipStatus: row.payslipStatus || row.status || '',
});

/** Normalises the `{ code, message, result }` paged payload used by /api/hrm. */
const normalizeHrmPage = (data, mapper) => {
    const info = data || {};
    const items = (Array.isArray(info.items) ? info.items : []).map(mapper);
    const total = payrollNumber(info.total);
    const page = Math.max(1, payrollNumber(info.page) || 1);
    const pageSize = Math.max(1, payrollNumber(info.pageSize) || PAYROLL_PAGE_SIZE);
    return {
        items,
        allItems: Array.isArray(info.allItems) ? info.allItems.map(mapper) : items,
        page,
        pageSize,
        total,
        totalPages: Math.max(1, payrollNumber(info.totalPages) || Math.ceil(total / pageSize)),
        from: payrollNumber(info.from) || (total ? (page - 1) * pageSize + 1 : 0),
        to: payrollNumber(info.to) || Math.min(page * pageSize, total),
        month: info.month || '',
    };
};

/* -------------------------------------------------------------------------- */
/* Recruitment position create — flat JSON body contract                       */
/* -------------------------------------------------------------------------- */

const POSITION_TEXT_FIELDS = ['department', 'location', 'type', 'description', 'salary', 'experience'];
const POSITION_ARRAY_FIELDS = ['responsibilities', 'requirements', 'benefits'];
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Coerce a boolean-ish value into a real boolean (defaults applied when absent). */
const toBooleanValue = (value, defaultValue) => {
    if (typeof value === 'boolean') return value;
    const normalized = String(value ?? '').trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'n', 'off'].includes(normalized)) return false;
    return defaultValue;
};

/** Coerce `openings` into a positive integer; invalid/blank/decimals fall back to 1. */
const toOpenings = (value) => {
    const parsed = Number(String(value ?? '').trim());
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
};

/** Trim an optional free-text field; blank values are dropped so server defaults apply. */
const toOptionalText = (value) => {
    const trimmed = String(value ?? '').trim();
    return trimmed || undefined;
};

/** Coerce newline-separated strings or arrays into a clean array of strings. */
const toStringArray = (value) => {
    const source = Array.isArray(value) ? value : typeof value === 'string' && value.trim() ? value.split(/\r?\n/) : [value];
    const items = source.map((item) => String(item ?? '').trim()).filter(Boolean);
    return items;
};

/** Normalise a deadline to ISO `YYYY-MM-DD`; blank/invalid values are dropped. */
const toIsoDate = (value) => {
    const raw = value instanceof Date ? value.toISOString() : String(value ?? '');
    const trimmed = raw.trim();
    return ISO_DATE_PATTERN.test(trimmed) ? trimmed : undefined;
};

/**
 * Build the flat JSON create-position body expected by the backend
 * (`POST /api/hrm/recruitment/positions`). Only schema fields are forwarded;
 * server-managed / unknown fields are stripped.
 */
export const normalizeCreatePositionPayload = (payload = {}) => {
    const body = {};
    const title = String(payload?.title ?? '').trim();
    if (title) body.title = title;
    POSITION_TEXT_FIELDS.forEach((field) => {
        const value = toOptionalText(payload?.[field]);
        if (value !== undefined) body[field] = value;
    });
    body.openings = toOpenings(payload?.openings);
    body.published = toBooleanValue(payload?.published, true);
    body.featured = toBooleanValue(payload?.featured, false);
    const deadline = toIsoDate(payload?.deadline);
    if (deadline) body.deadline = deadline;
    POSITION_ARRAY_FIELDS.forEach((field) => {
        body[field] = toStringArray(payload?.[field]);
    });
    return body;
};

/**
 * `PUT /api/hrm/recruitment/positions/{id}` accepts the same flat body as
 * create. `status` is intentionally excluded: closing a position has a
 * dedicated endpoint (`PUT .../positions/{id}/close`), so an edit form can
 * never accidentally change the lifecycle state.
 */
export const normalizeUpdatePositionPayload = (payload = {}) => {
    const body = normalizeCreatePositionPayload(payload);
    const slug = toOptionalText(payload?.slug);
    if (slug) body.slug = slug;
    return body;
};

/**
 * `POST/PUT /api/hrm/recruitment/candidates` and `.../candidates/{id}`.
 * `stageHistory` is read-only (owned by the backend); `attributes` is an
 * arbitrary object of extra fields and is passed through as-is.
 */
export const normalizeCandidatePayload = (payload = {}) => {
    const body = {};
    const name = String(payload?.name ?? '').trim();
    if (name) body.name = name;
    ['initials', 'role', 'stage', 'location', 'email', 'phone', 'experience', 'source'].forEach((field) => {
        const value = toOptionalText(payload?.[field]);
        if (value !== undefined) body[field] = value;
    });
    const applied = toIsoDate(payload?.applied);
    if (applied) body.applied = applied;
    if (payload?.rating !== undefined && payload?.rating !== null && payload?.rating !== '') {
        const rating = Number(payload.rating);
        if (Number.isFinite(rating)) body.rating = rating;
    }
    if (payload?.attributes && typeof payload.attributes === 'object' && !Array.isArray(payload.attributes)) {
        body.attributes = payload.attributes;
    }
    return body;
};

/**
 * `POST/PUT /api/hrm/recruitment/interviews`. The candidate id and ISO date
 * are required by the backend; other fields use the documented defaults
 * (duration 60, mode "Google Meet").
 */
export const normalizeInterviewPayload = (payload = {}) => {
    const body = {};
    const candidateId = String(payload?.candidateId ?? '').trim();
    if (candidateId) body.candidateId = candidateId;
    const date = toIsoDate(payload?.date);
    if (date) body.date = date;
    const time = toOptionalText(payload?.time);
    if (time) body.time = time;
    const duration = Number(String(payload?.duration ?? '').trim());
    body.duration = Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 60;
    body.mode = toOptionalText(payload?.mode) || 'Google Meet';
    const interviewer = toOptionalText(payload?.interviewer);
    if (interviewer) body.interviewer = interviewer;
    if (payload?.status === 'Cancelled') body.status = 'Cancelled';
    return body;
};

export const hrmApiService = {
    // permission catalogue — render role/permission forms from the BE, never hardcode roles
    async getPermissions() {
        return apiFetch(apiUrl('permission'));
    },

    // tasks — /api/tasks (TASK_VIEW to read, TASK_MANAGE to change, /me = auth only)
    async getTasks(filters = {}) {
        const { pageNumber = 1, pageSize = 30, title = '', status = '', employeeId = '' } = filters || {};
        return apiFetch(apiUrl(`tasks${qs({ pageNumber, pageSize, title, status, employeeId })}`));
    },
    async getMyTasks() {
        return apiFetch(apiUrl('tasks/me'));
    },
    async getTaskById(id) {
        return apiFetch(apiUrl(`tasks/detail${qs({ id })}`));
    },
    async createTask(payload) {
        return apiFetch(apiUrl('tasks'), { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateTask(id, payload) {
        return apiFetch(apiUrl(`tasks${qs({ id })}`), { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteTask(id) {
        return apiFetch(apiUrl(`tasks${qs({ id })}`), { method: 'DELETE' });
    },

    // metadata
    async getFilterOptions() {
        return request('/filter-options');
    },

    // holidays — public /api/holidays endpoint (not /api/hrm)
    async getHolidays(filters = {}) {
        const { pageNumber = 1, name = '' } = filters || {};
        return apiFetch(apiUrl(`holidays${qs({ pageNumber, name })}`));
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

    // recruitment — all endpoints live under the /api/hrm/recruitment/* module.
    // `apiFetch(apiUrl(...))` is used instead of the hardcoded BASE so the
    // configurable REACT_APP_API_BASE_URL is honoured consistently.
    async getRecruitmentOverview() {
        return apiFetch(apiUrl('hrm/recruitment/overview'));
    },
    async getRecruitmentSummary() {
        return apiFetch(apiUrl('hrm/recruitment/summary'));
    },

    /** GET /api/hrm/recruitment/positions — array of positions (string ids). */
    async getPositions() {
        return apiFetch(apiUrl('hrm/recruitment/positions'));
    },
    /**
     * Create a recruitment position (recruiter / `REC_ADD`).
     *
     * Contract: `POST /api/hrm/recruitment/positions` with a FLAT JSON body —
     * `title` required non-blank, optional typed fields with server defaults,
     * no server-managed fields (`id`/`status`/`candidates`/`created`/`postedDate`/
     * `slug` are ignored by the create endpoint). Success is HTTP 2xx with
     * `{ code, message, result }` (`code` is 303 here, not 0) and must be judged
     * by HTTP status + `result`, never by a hard-coded body code.
     */
    async createPosition(payload) {
        const body = normalizeCreatePositionPayload(payload);
        return apiFetch(apiUrl('hrm/recruitment/positions'), { method: 'POST', body: JSON.stringify(body) });
    },
    /** PUT /api/hrm/recruitment/positions/{id} — flat editable fields only. */
    async updatePosition(id, payload) {
        const body = normalizeUpdatePositionPayload(payload);
        return apiFetch(apiUrl(`hrm/recruitment/positions/${encode(id)}`), { method: 'PUT', body: JSON.stringify(body) });
    },
    /** DELETE /api/hrm/recruitment/positions/{id} (REC_DELETE). */
    async deletePosition(id) {
        return apiFetch(apiUrl(`hrm/recruitment/positions/${encode(id)}`), { method: 'DELETE' });
    },
    /** PUT /api/hrm/recruitment/positions/{id}/close — status becomes Closed. */
    async closePosition(id) {
        return apiFetch(apiUrl(`hrm/recruitment/positions/${encode(id)}/close`), { method: 'PUT' });
    },

    /** GET /api/hrm/recruitment/candidates — array of candidates. */
    async getCandidates() {
        return apiFetch(apiUrl('hrm/recruitment/candidates'));
    },
    /** GET /api/hrm/recruitment/candidates/{id} — candidate + interviews[]. */
    async getCandidateById(id) {
        return apiFetch(apiUrl(`hrm/recruitment/candidates/${encode(id)}`));
    },
    /** POST /api/hrm/recruitment/candidates — `name` required. */
    async createCandidate(payload) {
        const body = normalizeCandidatePayload(payload);
        return apiFetch(apiUrl('hrm/recruitment/candidates'), { method: 'POST', body: JSON.stringify(body) });
    },
    /** PUT /api/hrm/recruitment/candidates/{id} — stageHistory is read-only. */
    async updateCandidate(id, payload) {
        const body = normalizeCandidatePayload(payload);
        return apiFetch(apiUrl(`hrm/recruitment/candidates/${encode(id)}`), { method: 'PUT', body: JSON.stringify(body) });
    },
    /** DELETE /api/hrm/recruitment/candidates/{id} (REC_DELETE). */
    async deleteCandidate(id) {
        return apiFetch(apiUrl(`hrm/recruitment/candidates/${encode(id)}`), { method: 'DELETE' });
    },
    /** PUT /api/hrm/recruitment/candidates/{id}/stage — pipeline move. */
    async updateCandidateStage(id, stage) {
        return apiFetch(apiUrl(`hrm/recruitment/candidates/${encode(id)}/stage`), { method: 'PUT', body: JSON.stringify({ stage }) });
    },

    /** POST /api/hrm/recruitment/interviews — candidateId + ISO date required. */
    async scheduleInterview(payload) {
        const body = normalizeInterviewPayload(payload);
        return apiFetch(apiUrl('hrm/recruitment/interviews'), { method: 'POST', body: JSON.stringify(body) });
    },
    /** PUT /api/hrm/recruitment/interviews/{id} — edit a scheduled interview. */
    async updateInterview(id, payload) {
        const body = normalizeInterviewPayload(payload);
        return apiFetch(apiUrl(`hrm/recruitment/interviews/${encode(id)}`), { method: 'PUT', body: JSON.stringify(body) });
    },
    /** PUT /api/hrm/recruitment/interviews/{id}/cancel — status becomes Cancelled. */
    async cancelInterview(id) {
        return apiFetch(apiUrl(`hrm/recruitment/interviews/${encode(id)}/cancel`), { method: 'PUT' });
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

    // documents — read needs FILE_MANAGE or EMP_VIEW/SELF_VIEW; manage needs FILE_MANAGE
    async getDocuments(filters = {}) {
        const { pageNumber = 1, pageSize = 30, type = '', name = '' } = filters || {};
        return apiFetch(apiUrl(`documents${qs({ pageNumber, pageSize, type, name })}`));
    },
    async uploadFile(formData) {
        // Let the browser set the multipart boundary; apiClient forces
        // application/json by default, so override it here.
        return apiFetch(apiUrl('files/upload'), {
            method: 'POST',
            headers: { 'Content-Type': undefined },
            body: formData,
        });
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
    // `/api/dashboard/stats` is gated by REPORT_VIEW or SELF_VIEW.
    async getDashboardStats() {
        return apiFetch(apiUrl('dashboard/stats'));
    },
    // `/api/reports/{scope}` — each scope has its own permission on the BE.
    async getReport(scope = '') {
        const suffix = scope ? `/${encode(scope)}` : '';
        return apiFetch(apiUrl(`reports${suffix}`));
    },
    async getDashboardOverview() {
        return request('/dashboard/overview');
    },
    async getReportsOverview() {
        return request('/reports/overview');
    },

    // notifications / announcements / events / birthdays (SELF_VIEW; create ORG_MANAGE)
    async getAnnouncements() {
        return request('/announcements');
    },
    async createAnnouncement(payload) {
        return request('/announcements', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async getCompanyEvents(month = '') {
        return request(`/events${qs({ month })}`);
    },
    async getBirthdays(month = '') {
        return request(`/birthdays${qs({ month })}`);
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

    // payroll runs — `amount` is only the fallback basic salary for employees
    // without a salary record, never the net amount.
    async getPayrollRuns(filters = {}) {
        const { search = '', status = '', page, pageSize } = filters || {};
        return request(`/payroll-runs${qs({ search, status, page, pageSize })}`);
    },
    async createPayrollRun(payload) {
        return request('/payroll-runs', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updatePayrollRunStatus(id, status) {
        return request(`/payroll-runs/${encode(id)}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
    },
    async recalculatePayrollRun(id) {
        return request(`/payroll-runs/${encode(id)}/recalculate`, { method: 'POST' });
    },

    // Monthly salary table — computed by the backend, no run needs to exist.
    // `month` is required and must be `YYYY-MM`; page/pageSize are used here
    // (never `pageNumber`, which belongs to the legacy /api/salary_* module).
    async getPayrollTable(filters = {}) {
        const { month = '', department = '', page = 1, pageSize = PAYROLL_PAGE_SIZE } = filters || {};
        return normalizeHrmPage(await request(`/payroll-table${qs({ month, department, page, pageSize })}`), mapPayrollRow);
    },

    // Payslips generated when a payroll run is approved.
    async getPayslips(filters = {}) {
        const { employeeId = '', month = '', page = 1, pageSize = PAYROLL_PAGE_SIZE } = filters || {};
        return normalizeHrmPage(await request(`/payslips${qs({ employeeId, month, page, pageSize })}`), mapPayrollRow);
    },

    // Salary categories — GET /api/salary_categories (WageCateController, CATG_VIEW)
    async getSalaryCategories(filters = {}) {
        const { name = '', symbol = '', salaryType = '' } = filters || {};
        const data = await requestSalary(`/salary_categories${qs({
            pageNumber: salaryPageNumber(filters), name, symbol, salaryType: toApiSalaryType(salaryType),
        })}`);
        return normalizeSalaryList(data, mapCategory);
    },
    async createSalaryCategory(payload) {
        return salaryResult('/salary_categories', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateSalaryCategory(id, payload) {
        return salaryResult(`/salary_categories?wageCateId=${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteSalaryCategory(id) {
        return salaryResult(`/salary_categories?dayOffId=${encode(id)}`, { method: 'DELETE' });
    },

    // Fixed salaries — GET /api/salary_static_values (WageController, SAFI_VIEW)
    async getFixedSalary(filters = {}) {
        const { name = '', wageCategories = '', type = 'Lương cố định', id = '' } = filters || {};
        const data = await requestSalary(`/salary_static_values${qs({
            pageNumber: salaryPageNumber(filters), name, wageCategories, type, id,
        })}`);
        return normalizeSalaryList(data, mapWageItem);
    },
    async createFixedSalary(payload) {
        return salaryResult('/salary_static_values', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateFixedSalary(id, payload) {
        return salaryResult('/salary_static_values', { method: 'PUT', body: JSON.stringify({ id, ...(payload || {}) }) });
    },
    async deleteFixedSalary(id) {
        return salaryResult(`/salary_static_values?wageId=${encode(id)}`, { method: 'DELETE' });
    },

    // Monthly salaries — GET /api/salary_dynamic_values (WageMonthlyController, SAUP_VIEW)
    async getMonthlySalary(filters = {}) {
        const { name = '', time = '', wageCategories = '', type = 'Lương theo tháng', id = '' } = filters || {};
        const data = await requestSalary(`/salary_dynamic_values${qs({
            pageNumber: salaryPageNumber(filters), name, time, wageCategories, type, id,
        })}`);
        return normalizeSalaryList(data, mapWageItem);
    },
    async createMonthlySalary(payload) {
        return salaryResult('/salary_dynamic_values', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateMonthlySalary(id, payload) {
        return salaryResult('/salary_dynamic_values', { method: 'PUT', body: JSON.stringify({ id, ...(payload || {}) }) });
    },
    async deleteMonthlySalary(id) {
        return salaryResult(`/salary_dynamic_values?wageId=${encode(id)}`, { method: 'DELETE' });
    },

    // Salary tables — GET /api/salary_tables (PayrollController, SALA_VIEW)
    async getSalaryTables(filters = {}) {
        const { name = '', status = '', time = '', id = '' } = filters || {};
        const data = await requestSalary(`/salary_tables${qs({
            pageNumber: salaryPageNumber(filters), name, status, time, id,
        })}`);
        return normalizeSalaryList(data, mapPayrollRecord);
    },
    async getSalaryTableById(id) {
        const data = await requestSalary(`/salary_tables${qs({ pageNumber: 1, id })}`);
        const record = Array.isArray(data?.result) ? data.result[0] : null;
        if (!record) return null;
        const detail = mapPayrollRecord(record);
        const components = await salaryResult(`/salary_tables/wage?id=${encode(id)}`);
        return { ...detail, components: Array.isArray(components) ? components : [] };
    },
    async createSalaryTable(payload) {
        return salaryResult('/salary_tables', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateSalaryTable(id, payload) {
        return salaryResult(`/salary_tables?id=${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteSalaryTable(id) {
        return salaryResult(`/salary_tables?id=${encode(id)}`, { method: 'DELETE' });
    },

    // Salary formulas — GET /api/salary_formulas (FormulaController, CALC_VIEW)
    async getSalaryFormulas(filters = {}) {
        const { name = '', status = '' } = filters || {};
        const data = await requestSalary(`/salary_formulas${qs({
            pageNumber: salaryPageNumber(filters), name, status,
        })}`);
        return normalizeSalaryList(data, mapFormula);
    },
    /** All formula options for dropdowns (the legacy API is page-based). */
    async getSalaryFormulaOptions() {
        const first = await hrmApiService.getSalaryFormulas({ pageNumber: 1 });
        const items = [...(first.items || [])];
        for (let pageNumber = 2; pageNumber <= (first.totalPages || 1) && items.length < first.total; pageNumber += 1) {
            const next = await hrmApiService.getSalaryFormulas({ pageNumber });
            items.push(...(next.items || []));
        }
        return items;
    },
    async createSalaryFormula(payload) {
        return salaryResult('/salary_formulas', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async updateSalaryFormula(id, payload) {
        return salaryResult(`/salary_formulas?id=${encode(id)}`, { method: 'PUT', body: JSON.stringify(payload || {}) });
    },
    async deleteSalaryFormula(id) {
        return salaryResult(`/salary_formulas?id=${encode(id)}`, { method: 'DELETE' });
    },
};

