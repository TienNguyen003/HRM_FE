import { publicApiService, demoPublicData } from './publicApiService';

/**
 * Public API contract tests. With no backend public surface deployed, the
 * client falls back to demo data and a local application inbox; once the BE
 * implements docs/PUBLIC_API_SPEC.md the same code path uses real data.
 */

const jsonResponse = (body, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
});

describe('publicApiService', () => {
    beforeEach(() => {
        global.fetch = jest.fn();
        localStorage.clear();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    const job = demoPublicData.jobs[0];

    it('uses the real public jobs endpoint when available', async () => {
        global.fetch.mockResolvedValueOnce(jsonResponse({
            result: { items: [job], total: 1, departments: ['Engineering'] },
        }));
        const result = await publicApiService.getJobs({ page: 1, pageSize: 6 });
        expect(global.fetch.mock.calls[0][0]).toContain('/api/public/jobs?');
        expect(result.items[0].title).toBe(job.title);
        expect(result.total).toBe(1);
        expect(result.demo).toBeUndefined();
    });

    it('falls back to demo jobs when the public endpoint is not deployed', async () => {
        global.fetch.mockRejectedValueOnce(Object.assign(new Error('not found'), { status: 404 }));
        const result = await publicApiService.getJobs({ search: 'frontend', page: 1, pageSize: 6 });
        expect(result.demo).toBe(true);
        expect(result.items.length).toBeGreaterThan(0);
        expect(result.items[0].title.toLowerCase()).toContain('frontend');
    });

    it('hides closed / expired jobs from the public list', async () => {
        global.fetch.mockRejectedValueOnce(Object.assign(new Error('not found'), { status: 404 }));
        const result = await publicApiService.getJobs({ page: 1, pageSize: 20 });
        expect(result.items.every((item) => item.status === 'Open' && item.published)).toBe(true);
        expect(result.items.every((item) => new Date(item.deadline) >= new Date(new Date().toDateString()))).toBe(true);
    });

    it('returns a normalized job by slug', async () => {
        global.fetch.mockRejectedValueOnce(Object.assign(new Error('not found'), { status: 404 }));
        const result = await publicApiService.getJobBySlug(job.slug);
        expect(result.slug).toBe(job.slug);
        expect(Array.isArray(result.responsibilities)).toBe(true);
    });

    it('records an application locally in demo mode', async () => {
        // getJobBySlug -> 404 fallback; applications list -> 404 fallback; POST -> 404 fallback
        global.fetch
            .mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 }))
            .mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 }))
            .mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 }));

        const file = new File(['dummy'], 'cv.pdf', { type: 'application/pdf' });
        const result = await publicApiService.apply(job.slug, {
            fullName: 'Nguyen Van A',
            email: 'a@example.com',
            phone: '0901234567',
            currentPosition: 'Developer',
            experienceYears: '3',
        }, file);

        expect(result.stage).toBe('Applied');
        expect(result.jobSlug).toBe(job.slug);
        expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('rejects duplicate applications in demo mode', async () => {
        localStorage.setItem('hrm_public_applications', JSON.stringify([{
            email: 'a@example.com', jobSlug: job.slug,
        }]));
        global.fetch
            .mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 }))
            .mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 }));

        await expect(publicApiService.apply(job.slug, {
            email: 'a@example.com',
        }, null)).rejects.toMatchObject({ code: 'DUPLICATE_APPLICATION', status: 409 });
    });
});
