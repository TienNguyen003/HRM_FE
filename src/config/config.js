/**
 * Central runtime configuration.
 *
 * All endpoints come from `REACT_APP_*` environment variables so the same
 * bundle can be deployed to dev/staging/production without editing source.
 * See `.env.example` for the full list. Sensible localhost defaults are kept
 * for development only.
 */
const rawApiBase = process.env.REACT_APP_API_BASE_URL || 'http://localhost:2003/api/';
const normalisedApiBase = String(rawApiBase).endsWith('/') ? rawApiBase : `${rawApiBase}/`;

/** Base URL of the API (always ends with `/api/`). */
export const BASE_URL = normalisedApiBase;

/**
 * SockJS/STOMP endpoint of the API server.
 *
 * Derived from `BASE_URL` (never from `window.location.host`): in development
 * the page is served by CRA on :3000 while the API /ws endpoint runs on :2003.
 * The dev server answers unknown GET paths with `index.html`, so SockJS would
 * receive HTML instead of JSON frames. The URL handed to SockJS MUST use
 * `http:`/`https:` (SockJS opens the `ws`/`wss` transport itself); a `ws://`
 * or `wss://` scheme makes `new SockJS(...)` throw. A `ws(s)` value in
 * `REACT_APP_WS_URL` is normalised back to `http(s)`.
 */
const apiOrigin = new URL(BASE_URL).origin;
const defaultWsUrl = `${apiOrigin}/ws`;
const configuredWsUrl = process.env.REACT_APP_WS_URL || defaultWsUrl;
export const WS_URL = configuredWsUrl.replace(/^ws/, 'http');
