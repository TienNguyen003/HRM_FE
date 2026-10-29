import SockJS from 'sockjs-client';
import { Stomp } from '@stomp/stompjs';

import { WS_URL } from '../config/config';

export function WebSocketService({ urlWs, callback }) {
    // Factory form: stompjs calls it again to rebuild the socket on every reconnect.
    const stompClient = Stomp.over(() => new SockJS(WS_URL));

    stompClient.onWebSocketError = (errorEvent) => {
        console.error(`WebSocket error on ${WS_URL}:`, errorEvent);
    };
    stompClient.onStompError = (frame) => {
        console.error(`STOMP error on ${WS_URL}:`, frame.headers, frame.body);
    };

    stompClient.connect({}, () => {
        stompClient.subscribe(`/topic/${urlWs}`, (message) => {
            if (callback && typeof callback === 'function') {
                callback();
            }
        });
    });

    return () => {
        stompClient.deactivate();
    };
}
