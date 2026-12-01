import { BASE_URL } from '../config/config';

/**
 * Public Website API client.
 *
 * All calls go through the SAME database and API server as the internal
 * Dashboard, but through the dedicated, unauthenticated `/api/public/*` surface
 * (see PUBLIC_API_SPEC.md at the repo root for the backend contract). The public endpoints
 * never require a JWT and must only expose records that Recruiters published.
 *
 * FALLBACK: until the backend ships those endpoints, `demoPublicData` provides
 * read-through sample content and a local application inbox. It is used ONLY
 * when the public endpoint is missing (404) or rejects anonymous access
 * (401/403), never on genuine server errors. This keeps the public UI usable
 * today without embedding admin credentials in the browser.
 */

const PUBLIC_BASE = `${BASE_URL}public`;
const STORAGE_KEY = 'hrm_public_applications';

/** Demo records mirror the `/api/hrm/recruitment/positions` shape. */
const demoJobs = [
    {
        id: 'POS-1001',
        slug: 'senior-frontend-engineer',
        title: 'Senior Frontend Engineer',
        department: 'Engineering',
        location: 'Ho Chi Minh City',
        type: 'Full-time',
        experience: '3-5 years',
        salary: '25,000,000 - 35,000,000 VND',
        deadline: '2026-12-31',
        postedAt: '2026-11-10',
        openings: 2,
        status: 'Open',
        published: true,
        featured: true,
        description: 'We are looking for a Senior Frontend Engineer to build delightful, high-performance experiences for our HR platforms. You will work closely with product, design and backend teams to ship features used by thousands of employees every day.',
        responsibilities: [
            'Design and implement scalable, maintainable UI features with React and TypeScript.',
            'Collaborate with designers to translate Figma specs into pixel-accurate interfaces.',
            'Improve frontend performance, accessibility and cross-browser compatibility.',
            'Mentor junior engineers and contribute to code reviews and design discussions.',
        ],
        requirements: [
            '3+ years of professional experience with React and modern JavaScript/TypeScript.',
            'Strong understanding of component architecture, state management and testing.',
            'Experience with REST APIs, authentication flows and responsive design.',
            'Fluent English; Vietnamese is a plus.',
        ],
        benefits: [
            'Competitive salary with annual performance review.',
            'Hybrid working model and flexible hours.',
            'Premium health insurance for you and your dependents.',
            'Learning budget and internal tech talks.',
        ],
    },
    {
        id: 'POS-1002',
        slug: 'product-designer',
        title: 'Product Designer',
        department: 'Product & Design',
        location: 'Da Nang',
        type: 'Full-time',
        experience: '2-4 years',
        salary: '20,000,000 - 28,000,000 VND',
        deadline: '2026-12-15',
        postedAt: '2026-11-08',
        openings: 1,
        status: 'Open',
        published: true,
        featured: true,
        description: 'Join our design team to craft simple, human-centered products for the future of work. You will own end-to-end design for key product areas, from discovery through delivery.',
        responsibilities: [
            'Lead discovery, wireframing, prototyping and high-fidelity UI design.',
            'Run usability tests and iterate based on qualitative and quantitative feedback.',
            'Maintain and evolve our design system in Figma.',
        ],
        requirements: [
            '2+ years of product design experience with a strong portfolio.',
            'Proficiency in Figma, prototyping and design system thinking.',
            'Excellent communication skills and attention to detail.',
        ],
        benefits: ['Creative, collaborative environment.', 'Annual team retreat.', 'Equipment allowance.'],
    },
    {
        id: 'POS-1003',
        slug: 'hr-business-partner',
        title: 'HR Business Partner',
        department: 'People & Culture',
        location: 'Ha Noi',
        type: 'Full-time',
        experience: '4-6 years',
        salary: '22,000,000 - 30,000,000 VND',
        deadline: '2026-12-20',
        postedAt: '2026-11-05',
        openings: 1,
        status: 'Open',
        published: true,
        featured: false,
        description: 'Partner with business leaders to build high-performing teams, drive engagement and shape the employee experience across the organization.',
        responsibilities: ['Advise managers on talent, performance and organizational design.', 'Drive employee engagement initiatives.', 'Support recruitment and onboarding for key roles.'],
        requirements: ['4+ years in HRBP or generalist roles.', 'Strong coaching and stakeholder management skills.', 'Knowledge of Vietnamese labour law.'],
        benefits: ['Impactful role in a growing company.', 'Professional development support.'],
    },
    {
        id: 'POS-1004',
        slug: 'backend-engineer-nodejs',
        title: 'Backend Engineer (Node.js)',
        department: 'Engineering',
        location: 'Remote',
        type: 'Contract',
        experience: '2-4 years',
        salary: 'Negotiable',
        deadline: '2026-11-30',
        postedAt: '2026-11-02',
        openings: 3,
        status: 'Open',
        published: true,
        featured: true,
        description: 'Build robust APIs and services that power our recruitment and people analytics platform.',
        responsibilities: ['Design and implement RESTful APIs.', 'Optimize database queries and service performance.', 'Write tests and participate in on-call rotation.'],
        requirements: ['2+ years with Node.js and a relational database.', 'Understanding of auth, security and API design.', 'Comfortable working asynchronously in a remote team.'],
        benefits: ['Fully remote.', 'Flexible schedule.', 'Annual learning budget.'],
    },
    {
        id: 'POS-1005',
        slug: 'data-analyst',
        title: 'People Analytics Intern',
        department: 'People & Culture',
        location: 'Ho Chi Minh City',
        type: 'Part-time',
        experience: 'Internship',
        salary: '6,000,000 - 8,000,000 VND',
        deadline: '2026-12-01',
        postedAt: '2026-10-28',
        openings: 2,
        status: 'Open',
        published: true,
        featured: false,
        description: 'Help our People team turn HR data into actionable insights through dashboards and reports.',
        responsibilities: ['Prepare and clean datasets.', 'Build dashboards in Excel / Power BI.', 'Support ad-hoc analysis.'],
        requirements: ['Final-year student or recent graduate.', 'Strong Excel skills; SQL is a plus.', 'Curious and detail-oriented.'],
        benefits: ['Mentorship from senior analysts.', 'Flexible hours around classes.'],
    },
];

const demoStats = {
    openJobs: 5,
    totalCandidates: 1284,
    departments: 6,
    locations: 4,
    hiredThisYear: 96,
};

const demoTestimonials = [
    {
        id: 1,
        name: 'Nguyen Thi Mai',
        role: 'Engineering Manager',
        quote: 'The hiring process was transparent and fast. We found great teammates within three weeks, and every candidate felt respected throughout the journey.',
        initials: 'MN',
    },
    {
        id: 2,
        name: 'Tran Van An',
        role: 'Senior Frontend Engineer',
        quote: 'I joined as a candidate and immediately felt the culture: open feedback, real ownership, and a team that genuinely invests in your growth.',
        initials: 'AT',
    },
    {
        id: 3,
        name: 'Le Thi Hoa',
        role: 'Product Designer',
        quote: 'The career portal made it easy to understand the role before applying. The interview rounds were clear, thoughtful and well organized.',
        initials: 'HL',
    },
];

const asArray = (value) => (Array.isArray(value) ? value : []);

const unwrap = (data) => {
    if (data && typeof data === 'object' && 'result' in data) return data.result;
    return data;
};

const qs = (params = {}) => {
    const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
    if (!entries.length) return '';
    return `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()}`;
};

/** Only fall back when the public surface is not available; never on a 500. */
const shouldFallback = (error) => [401, 403, 404].includes(Number(error?.status));

const requestPublic = async (path, options = {}, config = {}) => {
    const response = await fetch(`${PUBLIC_BASE}${path}`, {
        ...options,
        headers: {
            Accept: 'application/json',
            ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
            ...(options.headers || {}),
        },
    });
    let body = null;
    try {
        body = await response.json();
    } catch {
        body = null;
    }
    if (!response.ok) {
        const error = new Error(body?.message || `Public API failed (${response.status})`);
        error.status = response.status;
        error.payload = body;
        throw error;
    }
    if (body && body.code !== undefined && body.code !== 303 && body.code !== 200) {
        const error = new Error(body.message || 'Public API failed');
        error.status = response.status;
        error.payload = body;
        throw error;
    }
    return unwrap(body) ?? (config.raw ? body : null);
};

/** Normalise the many job shapes the BE may return into one public model. */
export const normalizeJob = (item = {}) => {
    const title = item.title || item.name || item.jobTitle || '';
    const slug = item.slug || item.seoSlug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const listify = (value) => (Array.isArray(value) ? value : typeof value === 'string' && value.trim() ? value.split(/\n+/).map((line) => line.trim()).filter(Boolean) : []);
    return {
        ...item,
        id: item.id ?? item.jobId ?? item.positionId ?? slug,
        slug,
        title,
        department: item.department || item.departmentName || '',
        location: item.location || item.workplace || item.city || '',
        type: item.type || item.employmentType || item.jobType || 'Full-time',
        experience: item.experience || item.experienceLevel || '',
        salary: item.salary || item.salaryRange || item.salaryText || '',
        deadline: item.deadline || item.applicationDeadline || item.expiryDate || '',
        postedAt: item.postedAt || item.createdAt || item.created || '',
        openings: Number(item.openings ?? item.quantity ?? 1) || 1,
        status: item.status || 'Open',
        published: item.published === undefined ? true : Boolean(item.published),
        featured: Boolean(item.featured),
        description: item.description || item.summary || '',
        responsibilities: listify(item.responsibilities || item.duties),
        requirements: listify(item.requirements || item.requirement),
        benefits: listify(item.benefits || item.perks),
    };
};

const isOpenForApplications = (job, today = new Date()) => {
    if (!job.published) return false;
    const status = String(job.status || '').toLowerCase();
    if (['closed', 'draft', 'hidden', 'archived', 'cancelled', 'paused'].includes(status)) return false;
    if (!job.deadline) return true;
    const deadline = new Date(job.deadline);
    return !Number.isNaN(deadline.getTime()) && deadline.getTime() >= new Date(today.toDateString()).getTime();
};

/* -------------------------------------------------------------------------- */
/* Local application inbox — only used with demo fallback data                */
/* -------------------------------------------------------------------------- */

const readLocalApplications = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const writeLocalApplication = (application) => {
    const applications = readLocalApplications();
    applications.unshift(application);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
    return application;
};

const saveCvLocally = (file) => new Promise((resolve, reject) => {
    if (!file) {
        resolve('');
        return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc file CV.'));
    reader.readAsDataURL(file);
});

export const publicApiService = {
    /** Public jobs that are published and still accepting applications. */
    async getJobs(filters = {}) {
        try {
            const data = await requestPublic(`/jobs${qs(filters)}`);
            // The endpoint may return `{ items, total, ... }` or a plain array.
            if (Array.isArray(data)) return { items: data.map(normalizeJob), total: data.length };
            return {
                items: asArray(data?.items || data?.jobs).map(normalizeJob),
                total: Number(data?.total ?? data?.totalItems ?? asArray(data?.items).length),
                departments: asArray(data?.departments),
                locations: asArray(data?.locations),
                employmentTypes: asArray(data?.employmentTypes),
                experienceLevels: asArray(data?.experienceLevels),
            };
        } catch (error) {
            if (!shouldFallback(error)) throw error;
            let items = demoJobs.map(normalizeJob).filter((job) => isOpenForApplications(job));
            const query = String(filters.search || filters.keyword || '').trim().toLowerCase();
            if (query) items = items.filter((job) => [job.title, job.department, job.description].join(' ').toLowerCase().includes(query));
            if (filters.department) items = items.filter((job) => job.department === filters.department);
            if (filters.location) items = items.filter((job) => job.location === filters.location);
            if (filters.type) items = items.filter((job) => job.type === filters.type);
            if (filters.experience) items = items.filter((job) => job.experience === filters.experience);
            const sort = String(filters.sort || 'newest');
            items = [...items].sort((a, b) => {
                if (sort === 'deadline') return String(a.deadline).localeCompare(String(b.deadline));
                if (sort === 'title') return a.title.localeCompare(b.title);
                return String(b.postedAt).localeCompare(String(a.postedAt));
            });
            const page = Math.max(1, Number(filters.page) || 1);
            const pageSize = Math.max(1, Number(filters.pageSize) || 6);
            return {
                items: items.slice((page - 1) * pageSize, page * pageSize),
                total: items.length,
                departments: [...new Set(demoJobs.map((job) => job.department))],
                locations: [...new Set(demoJobs.map((job) => job.location))],
                employmentTypes: [...new Set(demoJobs.map((job) => job.type))],
                experienceLevels: [...new Set(demoJobs.map((job) => job.experience))],
                demo: true,
            };
        }
    },

    /** Featured jobs for the homepage; falls back to the featured demo jobs. */
    async getFeaturedJobs(limit = 6) {
        try {
            const data = await requestPublic(`/jobs/featured${qs({ limit })}`);
            return asArray(data).map(normalizeJob);
        } catch (error) {
            if (!shouldFallback(error)) throw error;
            return demoJobs.filter((job) => job.featured && isOpenForApplications(job)).slice(0, limit).map(normalizeJob);
        }
    },

    /** Single job by SEO slug (or id, for backward compatibility). */
    async getJobBySlug(slug) {
        try {
            return normalizeJob(await requestPublic(`/jobs/${encodeURIComponent(slug)}`));
        } catch (error) {
            if (!shouldFallback(error)) throw error;
            const job = demoJobs.find((item) => item.slug === slug || item.id === slug);
            return job && isOpenForApplications(job) ? normalizeJob(job) : null;
        }
    },

    /** Aggregate numbers shown on the homepage. */
    async getStats() {
        try {
            return await requestPublic('/stats');
        } catch (error) {
            if (!shouldFallback(error)) throw error;
            return { ...demoStats, demo: true };
        }
    },

    async getTestimonials() {
        try {
            return asArray(await requestPublic('/testimonials'));
        } catch (error) {
            if (!shouldFallback(error)) throw error;
            return demoTestimonials;
        }
    },

    /**
     * Submit an application. The backend inserts the Candidate + Application
     * into the SAME tables used by the internal Dashboard. CV is uploaded
     * through the existing /api/files/upload storage when the public endpoint
     * accepts it; otherwise the demo inbox keeps the payload locally.
     */
    async apply(jobSlug, payload, cvFile) {
        const job = await publicApiService.getJobBySlug(jobSlug);
        if (!job) {
            const error = new Error('Công việc này đã đóng hoặc không còn tồn tại.');
            error.status = 404;
            throw error;
        }

        // Duplicate check mirrors the internal logic: one application per
        // candidate email + job.
        let applications = [];
        try {
            applications = asArray(await requestPublic('/applications'));
            if (applications.some((item) => String(item.email || '').toLowerCase() === String(payload.email || '').toLowerCase() && String(item.jobSlug || item.jobId) === String(job.slug))) {
                const error = new Error('Bạn đã ứng tuyển vào vị trí này. Vui lòng không gửi lại hồ sơ trùng.');
                error.status = 409;
                error.code = 'DUPLICATE_APPLICATION';
                throw error;
            }
        } catch (error) {
            if (error.code === 'DUPLICATE_APPLICATION') throw error;
            if (!shouldFallback(error)) throw error;
            applications = readLocalApplications();
            if (applications.some((item) => String(item.email || '').toLowerCase() === String(payload.email || '').toLowerCase() && item.jobSlug === job.slug)) {
                const duplicate = new Error('Bạn đã ứng tuyển vào vị trí này. Vui lòng không gửi lại hồ sơ trùng.');
                duplicate.status = 409;
                duplicate.code = 'DUPLICATE_APPLICATION';
                throw duplicate;
            }
        }

        const formData = new FormData();
        Object.entries({ ...payload, jobSlug: job.slug, jobId: job.id, jobTitle: job.title }).forEach(([key, value]) => {
            if (value !== undefined && value !== null) formData.append(key, String(value));
        });
        if (cvFile) formData.append('cv', cvFile);

        try {
            return await requestPublic('/applications', { method: 'POST', body: formData });
        } catch (error) {
            if (!shouldFallback(error)) throw error;
            // Demo mode: keep the application locally so the flow is fully
            // testable until the backend endpoint is available.
            const cvData = await saveCvLocally(cvFile);
            return writeLocalApplication({
                ...payload,
                id: `APP-${Date.now()}`,
                jobSlug: job.slug,
                jobId: job.id,
                jobTitle: job.title,
                cvName: cvFile?.name || '',
                cvData,
                stage: 'Applied',
                submittedAt: new Date().toISOString(),
                demo: true,
            });
        }
    },
};

export const demoPublicData = { jobs: demoJobs, stats: demoStats, testimonials: demoTestimonials };
export default publicApiService;
