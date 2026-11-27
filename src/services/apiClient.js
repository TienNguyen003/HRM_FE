import { BASE_URL } from '../config/config';

/**
 * Centralised HTTP layer for the whole FE.
 *
 * Contract with the BE (see GlobalExceptionHandler / ErrorCode):
 *   - Always prioritise the HTTP status code. The body `code` stays at its
 *     legacy values (303 success, 504 generic/validation/401, 505 forbidden)
 *     and must NOT be used to decide success/failure.
 *   - 400 -> show the BE message (it names the invalid param / field).
 *   - 401 -> try POST /api/auth/refresh once; if that still fails, go to login.
 *   - 403 -> toast "Bạn không có quyền".
 *   - 404 -> toast "Không tìm thấy" (wrong path or path param).
 *   - 500 -> toast a system error and log the traceId when present.
 *
 * Errors are thrown as `ApiError` with `status`, `code`, `message`, `payload`
 * and `traceId` so individual screens can still specialise the message.
 */

const TOKEN_KEY = 'authorizationData';
const REFRESH_PATH = 'auth/refresh';

export const getToken = () => (typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) || '' : '');
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

/** One refresh in flight at a time; a failed refresh logs the user out once. */
let refreshPromise = null;

const redirectLogin = (message) => {
    clearToken();
    if (typeof window !== 'undefined') {
        if (message) sessionStorage.setItem('authMessage', message);
        window.location.assign('/login');
    }
};

const readBody = async (res) => {
    try {
        return await res.json();
    } catch {
        return null;
    }
};

const extractMessage = (body, status) => {
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (message && !/^Uncategorized error$/i.test(message)) return message;
    return DEFAULT_MESSAGES[status] || 'Request failed';
};

export const DEFAULT_MESSAGES = {
    400: 'Dữ liệu không hợp lệ.',
    401: 'Phiên đăng nhập đã hết, vui lòng đăng nhập lại.',
    403: 'Bạn không có quyền',
    404: 'Không tìm thấy',
    500: 'Lỗi hệ thống. Vui lòng thử lại sau.',
};

export class ApiError extends Error {
    constructor({ status, code, message, payload, traceId }) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.payload = payload;
        this.traceId = traceId;
    }
}

/** Human-facing handler. Screens may pass `toast: false` to handle it locally. */
export const reportApiError = (error, { toast = true } = {}) => {
    if (!error || error.handled) return error;
    const status = Number(error.status);
    let message = error.message;

    if (status === 403) message = DEFAULT_MESSAGES[403];
    else if (status === 404) message = DEFAULT_MESSAGES[404];
    else if (status === 500) {
        message = DEFAULT_MESSAGES[500];
        // traceId is optional: the BE envelope does not always carry one, but
        // proxies/gateways may add it under either spelling.
        const traceId = error.traceId;
        // eslint-disable-next-line no-console
        console.error('[API 500]', { traceId, original: error.payload ?? error.message });
    }

    error.handled = true;
    if (toast && typeof window !== 'undefined') {
        // Lazy import keeps the module usable in non-React contexts/tests.
        import('react-toastify').then(({ toast: notify }) => notify.error(message));
    }
    return error;
};

const refreshAccessToken = async () => {
    if (!refreshPromise) {
        refreshPromise = (async () => {
            const token = getToken();
            if (!token) throw new Error('NO_TOKEN');
            const res = await fetch(`${BASE_URL}${REFRESH_PATH}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ token }),
            });
            const body = await readBody(res);
            // Success is defined by the HTTP status, not the legacy body code.
            const newToken = res.ok ? body?.result?.token : null;
            if (!newToken) throw new Error('REFRESH_FAILED');
            setToken(newToken);
            return newToken;
        })().finally(() => {
            refreshPromise = null;
        });
    }
    return refreshPromise;
};

/**
 * Perform one fetch and normalise the response.
 * @param {string} url absolute URL
 * @param {object} options fetch options (headers merged, JSON body string supported)
 * @param {object} config { retryOn401 = true, toast = true, raw = false }
 */
export const apiFetch = async (url, options = {}, config = {}) => {
    const { retryOn401 = true, toast = true, raw = false } = config;
    const token = getToken();
    const doFetch = (authToken) =>
        fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                ...(options.headers || {}),
            },
        });

    let res;
    try {
        res = await doFetch(token);
    } catch (networkError) {
        const error = new ApiError({ status: 0, message: 'Unable to reach the server.' });
        reportApiError(error, { toast });
        throw error;
    }

    if (res.status === 401 && retryOn401 && !String(url).includes(REFRESH_PATH)) {
        try {
            await refreshAccessToken();
            return apiFetch(url, options, { ...config, retryOn401: false });
        } catch {
            redirectLogin(DEFAULT_MESSAGES[401]);
            const error = new ApiError({ status: 401, message: DEFAULT_MESSAGES[401] });
            error.handled = true;
            throw error;
        }
    }

    const body = await readBody(res);
    const traceId = (body?.traceId ?? body?.trace_id ?? res.headers?.get?.('x-trace-id')) || undefined;

    if (!res.ok) {
        const status = res.status;
        const beMessage = extractMessage(body, status);
        // 400 keeps the BE message (it names the invalid param/field); other
        // statuses get the canonical Vietnamese message. The raw BE message is
        // kept on `payload` for logging.
        const message = status === 400 || status === 0
            ? beMessage
            : DEFAULT_MESSAGES[status] || beMessage;
        const error = new ApiError({
            status,
            code: body?.code ?? body?.errorCode,
            message,
            payload: body,
            traceId,
        });
        error.beMessage = beMessage;
        reportApiError(error, { toast });
        throw error;
    }

    if (raw) return { body, response: res };
    return (body && (body.result ?? body)) ?? null;
};

/** Build an absolute URL under BASE_URL (`/api/`). */
export const apiUrl = (path) => `${BASE_URL}${String(path).replace(/^\/+/, '')}`;
