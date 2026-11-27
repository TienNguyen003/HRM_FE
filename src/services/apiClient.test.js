import { apiFetch, ApiError, DEFAULT_MESSAGES } from './apiClient';

const ok = (body, status = 200, headers = {}) =>
    Promise.resolve({
        ok: true,
        status,
        headers: { get: () => null, ...headers },
        json: () => Promise.resolve(body),
    });
const fail = (body, status) =>
    Promise.resolve({
        ok: false,
        status,
        headers: { get: () => null },
        json: () => Promise.resolve(body),
    });

beforeEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
    // jsdom does not implement real navigation.
    delete window.location;
    window.location = { assign: jest.fn(), href: '/' };
});

describe('centralised HTTP error handling', () => {
    test('prioritises HTTP status over the legacy body code (500 with body code 504)', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(global, 'fetch').mockImplementation(() =>
            fail({ code: 504, message: 'Uncategorized error' }, 500),
        );
        expect.assertions(4);
        try {
            await apiFetch('http://localhost/api/hrm/x', {}, { toast: false });
        } catch (error) {
            expect(error).toBeInstanceOf(ApiError);
            expect(error.status).toBe(500);
            expect(error.message).toBe(DEFAULT_MESSAGES[500]);
            expect(error.code).toBe(504); // legacy code preserved
        }
    });

    test('403 shows the permission message, 404 shows "Không tìm thấy"', async () => {
        jest.spyOn(global, 'fetch')
            .mockImplementationOnce(() => fail({ code: 505, message: "You don't have permission" }, 403));
        await expect(apiFetch('http://localhost/api/tasks', {}, { toast: false }))
            .rejects.toMatchObject({ status: 403, message: DEFAULT_MESSAGES[403] });

        jest.spyOn(global, 'fetch')
            .mockImplementationOnce(() => fail({ code: 504, message: 'nope' }, 404));
        await expect(apiFetch('http://localhost/api/tasks/999', {}, { toast: false }))
            .rejects.toMatchObject({ status: 404, message: DEFAULT_MESSAGES[404] });
    });

    test('400 surfaces the backend validation message verbatim', async () => {
        jest.spyOn(global, 'fetch').mockImplementation(() =>
            fail({ code: 504, message: 'Không thể chuyển đợt lương từ Draft sang Paid.' }, 400),
        );
        await expect(apiFetch('http://localhost/api/hrm/payroll-runs/PR-001/status', {}, { toast: false }))
            .rejects.toMatchObject({ status: 400, message: 'Không thể chuyển đợt lương từ Draft sang Paid.' });
    });

    test('logs traceId on a 500 response', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(global, 'fetch').mockImplementation(() =>
            fail({ code: 504, message: 'Uncategorized error', traceId: 'trace-123' }, 500),
        );
        try {
            await apiFetch('http://localhost/api/hrm/x', {}, { toast: false });
        } catch {
            // expected
        }
        expect(log).toHaveBeenCalled();
        expect(log.mock.calls[0][1].traceId).toBe('trace-123');
    });
});

describe('401 refresh flow (token invalidation after permission/password change)', () => {
    test('refreshes once, retries and succeeds with the new token', async () => {
        localStorage.setItem('authorizationData', 'old-token');
        jest.spyOn(global, 'fetch')
            .mockImplementationOnce(() => fail({ code: 504, message: 'Unauthenticated' }, 401))
            .mockImplementationOnce(() => ok({ result: { token: 'new-token' } }, 200))
            .mockImplementationOnce(() => ok({ result: { ok: true } }, 200));

        const result = await apiFetch('http://localhost/api/hrm/employees');
        expect(result).toEqual({ ok: true });
        expect(localStorage.getItem('authorizationData')).toBe('new-token');
        expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    test('when refresh fails the request is rejected with 401 and no stale token is kept', async () => {
        localStorage.setItem('authorizationData', 'old-token');
        jest.spyOn(global, 'fetch')
            .mockImplementationOnce(() => fail({ code: 504 }, 401))
            .mockImplementationOnce(() => fail({ code: 504 }, 401));

        await expect(apiFetch('http://localhost/api/hrm/employees', {}, { toast: false }))
            .rejects.toMatchObject({ status: 401 });
        expect(localStorage.getItem('authorizationData')).toBeNull();
    });
});
