import { introspect } from './checkToken';

beforeEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
});

/**
 * Regression: apiFetch unwraps the `{ code, result }` envelope, so introspect
 * receives `{ valid: true }` — NOT `{ result: { valid: true } }`. Reading the
 * latter made every valid token look invalid and bounced admins to /login.
 */
test('introspect returns { valid } from the unwrapped introspect result', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(() =>
        Promise.resolve({
            ok: true,
            status: 200,
            headers: { get: () => null },
            json: () => Promise.resolve({ code: 303, result: { valid: true } }),
        }),
    );
    await expect(introspect('any-token')).resolves.toEqual({ valid: true });
});

test('introspect returns { valid: false } when the token is invalid', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(() =>
        Promise.resolve({
            ok: true,
            status: 200,
            headers: { get: () => null },
            json: () => Promise.resolve({ code: 303, result: { valid: false } }),
        }),
    );
    await expect(introspect('stale-token')).resolves.toEqual({ valid: false });
});
