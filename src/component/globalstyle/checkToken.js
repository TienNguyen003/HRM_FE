import { apiFetch, apiUrl, getToken, refreshToken } from '../../services/apiClient';

const redirectLogin = () => {
    return (window.location.href = '/login');
};

export const isCheck = async () => {
    const token = getToken();
    if (!token) {
        redirectLogin();
        return;
    }
    try {
        const data = await apiFetch(apiUrl('auth/introspect'), {
            method: 'POST',
            body: JSON.stringify({ token }),
        });
        if (data && data.valid === false) redirectLogin();
    } catch {
        redirectLogin();
    }
};

export const introspect = async (token) => {
    if (!token) return { valid: false };
    try {
        // Introspect is public on the BE; no Authorization header needed.
        // apiFetch already unwraps `{ code, result }`, so this is `{ valid }`.
        const result = await apiFetch(apiUrl('auth/introspect'), {
            method: 'POST',
            body: JSON.stringify({ token }),
        }, { retryOn401: false, toast: false });
        return { valid: Boolean(result?.valid) };
    } catch {
        return { valid: false };
    }
};

export const getMyInfo = async (token) => {
    if (!token) return undefined;
    const result = await apiFetch(apiUrl('users/myInfo'), {
        headers: { Authorization: `Bearer ${token}` },
    });
    return result;
};

export const reloadAfterDelay = (delay) => {
    setTimeout(() => {
        window.location.reload();
    }, delay);
};

/**
 * Refresh via the single central entry point. Kept as a named export for the
 * legacy callers; `token` is accepted for signature compatibility but ignored
 * because the central layer owns the (possibly rotated) refresh token.
 */
export { refreshToken };
