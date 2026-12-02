import SockJS from 'sockjs-client';
import { Stomp } from '@stomp/stompjs';

import { WS_URL } from '../config/config';
import { getToken } from '../services/apiClient';

/** Topic segment allow-list: never interpolate arbitrary/user input into a topic. */
const SAFE_TOPIC = /^[A-Za-z0-9_-]+$/;

export function WebSocketService({ urlWs, callback }) {
    if (!SAFE_TOPIC.test(String(urlWs || ''))) {
        // eslint-disable-next-line no-console
        console.warn('[WS] Ignoring unsafe topic name:', urlWs);
        return () => {};
    }

    // Factory form: stompjs calls it again to rebuild the socket on reconnect.
    const stompClient = Stomp.over(() => new SockJS(WS_URL));

    stompClient.onWebSocketError = (errorEvent) => {
        // eslint-disable-next-line no-console
        console.error(`WebSocket error on ${WS_URL}:`, errorEvent?.message || errorEvent);
    };
    stompClient.onStompError = (frame) => {
        // Never log frame bodies: they may carry session/token data.
        // eslint-disable-next-line no-console
        console.error(`STOMP error on ${WS_URL}:`, frame?.headers?.message || 'unknown');
    };

    const token = getToken();
    // Authenticate the CONNECT frame when a token is available. The BE should
    // also authorise each subscription topic.
    stompClient.connect(token ? { Authorization: `Bearer ${token}` } : {}, () => {
        stompClient.subscribe(`/topic/${urlWs}`, (message) => {
            if (callback && typeof callback === 'function') {
                // Pass the raw body so callers can validate before re-fetching.
                callback(message?.body);
            }
        });
    });

    return () => {
        stompClient.deactivate();
    };
}
