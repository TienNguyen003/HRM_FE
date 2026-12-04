import { BASE_URL } from '../config/config';

/**
 * Service for the legacy `/api/cv`, `/api/assessment`, `/api/require` and
 * `/api/job_posting` endpoints used by the CV screening / candidate scoring
 * screens. These endpoints live outside the `/api/hrm` namespace, so they do
 * not go through `hrmApiService`.
 *
 * All calls use the same `authorizationData` token as the rest of the app and
 * unwrap the standard `{ code, result }` envelope.
 */
const getToken = () => (typeof localStorage !== 'undefined' ? localStorage.getItem('authorizationData') || '' : '');

const apiRequest = async (path, options = {}) => {
    const headers = { Authorization: `Bearer ${getToken()}` };
    // JSON bodies set their own content type; FormData must let the browser
    // add the multipart boundary itself.
    if (options.body && !(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(`${BASE_URL}${path}`, {
        method: options.method || 'GET',
        headers: { ...headers, ...(options.headers || {}) },
        body: options.body,
    });

    let data = null;
    try {
        data = await response.json();
    } catch (error) {
        data = null;
    }
    if (!response.ok) {
        const error = new Error((data && data.message) || (data && data.code) || 'REQUEST_FAILED');
        error.status = response.status;
        error.code = data && data.code;
        throw error;
    }
    if (data && data.code !== undefined && data.code !== 303) {
        const error = new Error(data.message || String(data.code));
        error.code = data.code;
        throw error;
    }
    if (data && data.result !== undefined && data.page !== undefined) {
        return { items: asArray(data.result), page: data.page };
    }
    return (data && data.result !== undefined ? data.result : data) ?? null;
};

const asArray = (value) => (Array.isArray(value) ? value : []);

export const cvAssessmentService = {
    // assessment / requirement metadata
    async getAssessments() {
        return asArray(await apiRequest('assessment'));
    },
    async getRequirements(assessmentId) {
        if (!assessmentId) return [];
        return asArray(await apiRequest(`require/assess${buildQuery({ assessId: assessmentId })}`));
    },
    async getJobPostings() {
        return asArray(await apiRequest('job_posting'));
    },
    async createAssessment(payload) {
        return apiRequest('assessment', { method: 'POST', body: JSON.stringify(payload || {}) });
    },
    async createRequirement(payload) {
        return apiRequest('require', { method: 'POST', body: JSON.stringify(payload || {}) });
    },

    /**
     * Screen uploaded CVs against an assessment stored on the server.
     * `assessmentId` is sent both as a query parameter (per the API contract)
     * and as a form field. Client-built criteria (`data`) are deliberately not
     * sent anymore: the backend reads requirements from the DB.
     */
    async filterCv({ assessmentId, positionId, files = [] }) {
        const formData = new FormData();
        asArray(files).forEach((file) => formData.append('file', file));
        formData.append('assessmentId', String(assessmentId));
        if (positionId) formData.append('positionId', String(positionId));
        return apiRequest(`cv/filter${buildQuery({ assessmentId, positionId })}`, { method: 'POST', body: formData });
    },

    // candidate scoring (candidateId here is disqualifiedId / screening record id)
    async getCandidateScores(candidateId) {
        return apiRequest(`cv/assess/${encodeURIComponent(String(candidateId))}`);
    },
    async saveCandidateScores(candidateId, { assessmentId, scores = [] }) {
        return apiRequest(`cv/assess/${encodeURIComponent(String(candidateId))}`, {
            method: 'POST',
            body: JSON.stringify({ assessmentId, scores }),
        });
    },

    // Screening candidates (Phase 1 - HrmCandidate master, Disqualified as screening artifact)
    async getScreeningCandidates(params = {}) {
        return apiRequest(`cv/screening-candidates${buildQuery(params)}`);
    },
    async getScreeningCandidate(id) {
        return apiRequest(`cv/screening-candidates/${encodeURIComponent(String(id))}`);
    },
    async promoteScreeningCandidate(disqualifiedId, payload = {}) {
        return apiRequest(`cv/screening-candidates/${encodeURIComponent(String(disqualifiedId))}/promote`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },
    async backfillScreeningLinks() {
        return apiRequest('cv/screening-candidates/backfill-links', { method: 'POST' });
    },
};

function buildQuery(params = {}) {
    const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
    if (!entries.length) return '';
    return `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()}`;
}

export default cvAssessmentService;
