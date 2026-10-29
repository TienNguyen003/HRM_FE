export const BASE_URL = 'http://localhost:2003/api/';

/**
 * SockJS/STOMP endpoint of the API server.
 *
 * It MUST be derived from `BASE_URL` and never from `window.location.host`.
 * In development the page is served by the CRA dev server on :3000 while the API
 * (and its /ws endpoint) runs on :2003. The dev server answers every unknown GET
 * path with `index.html`, so SockJS would receive `<!DOCTYPE html>` where it expects
 * JSON frames and the browser would throw `SyntaxError: Unexpected token '<'`.
 */
export const WS_URL = `${new URL(BASE_URL).origin}/ws`;