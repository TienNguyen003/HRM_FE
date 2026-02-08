import SockJS from 'sockjs-client';
import { Stomp } from '@stomp/stompjs';

export function WebSocketService({ urlWs, callback }) {
    const socket = new SockJS(`${window.location.protocol}//${window.location.host}/ws`);
    const stompClient = Stomp.over(socket);

    stompClient.connect({}, () => {
        stompClient.subscribe(`/topic/${urlWs}`, (message) => {
            if (callback && typeof callback === 'function') {
                callback();
            }
        });
    });

    return () => {
        if (stompClient) {
            stompClient.disconnect();
        }
    };
}
