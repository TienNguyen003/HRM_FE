import { BASE_URL } from '../../config/config';
import { apiFetch, apiUrl, getToken } from '../../services/apiClient';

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
 * Refresh via the central API client so 401 handling/refresh single-flight and
 * success detection (HTTP status, not legacy body code) stay consistent.
 */
export const refreshToken = async (token) => {
    try {
        const result = await apiFetch(apiUrl('auth/refresh'), {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: JSON.stringify({ token }),
        }, { retryOn401: false });
        return result?.token || null;
    } catch (error) {
        console.error('Error refreshing token:', error?.message);
        return null;
    }
};
