import { useCallback, useEffect, useRef, useState } from 'react';
import classNames from 'classnames/bind';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import routesConfig from '../../../config/routes';
import { hrmService } from '../../../services/hrmService';
import styles from './shell.module.scss';

const cx = classNames.bind(styles);

/* Dismiss a floating panel on outside click and Escape (mirrors Shell). */
function useDismissable(isOpen, onDismiss) {
    const ref = useRef(null);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onPointerDown = (event) => {
            if (ref.current && !ref.current.contains(event.target)) onDismiss();
        };
        const onKeyDown = (event) => {
            if (event.key === 'Escape') onDismiss();
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, onDismiss]);

    return ref;
}

const RECENT_LIMIT = 5;

export default function NotificationBell({ unread, setUnread }) {
    const { t } = useTranslation(['notifications', 'translation']);
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);

    const close = useCallback(() => setOpen(false), []);
    const ref = useDismissable(open, close);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            setItems(await hrmService.getNotifications());
        } catch (loadError) {
            setItems([]);
        } finally {
            setLoading(false);
        }
    }, []);

    const toggle = () => {
        const next = !open;
        setOpen(next);
        if (next) load();
    };

    const markRead = async (id) => {
        const target = items.find((item) => item.id === id);
        try {
            await hrmService.markNotificationRead(id);
            setItems((current) => current.map((item) => (item.id === id ? { ...item, unread: false } : item)));
            if (target?.unread) setUnread((count) => Math.max(0, count - 1));
        } catch (readError) {
            // Leave the row as-is; the full page exposes retry.
        }
    };

    const markAllRead = async () => {
        try {
            await hrmService.markAllNotificationsRead();
            setItems((current) => current.map((item) => ({ ...item, unread: false })));
            setUnread(0);
        } catch (allError) {
            // Keep current state on failure.
        }
    };

    const viewAll = () => {
        close();
        navigate(routesConfig.notifications);
    };

    const recent = items.slice(0, RECENT_LIMIT);

    return (
        <div className={cx('notifBell')} ref={ref}>
            <button
                type="button"
                className={cx('iconButton', 'bell')}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={
                    unread > 0
                        ? t('shell.notificationsUnread', { count: unread, defaultValue: `Notifications, ${unread} unread` })
                        : t('shell.notifications', 'Notifications')
                }
                onClick={toggle}
            >
                <i className="far fa-bell" aria-hidden="true" />
                {unread > 0 && <span className={cx('bellBadge')}>{unread > 9 ? '9+' : unread}</span>}
            </button>

            {open && (
                <div className={cx('dropdown', 'notifPopover')} role="menu">
                    <div className={cx('dropdownHead')}>
                        <div>
                            <strong>{t('title', 'Notifications')}</strong>
                            <small>{t('center.unreadCount', { count: unread, defaultValue: `${unread} unread updates` })}</small>
                        </div>
                        <button
                            type="button"
                            className={cx('notifMarkAll')}
                            onClick={markAllRead}
                            disabled={!unread}
                            aria-label={t('actions.markAllRead', 'Mark all as read')}
                            title={t('actions.markAllRead', 'Mark all as read')}
                        >
                            <i className="fas fa-check-double" aria-hidden="true" />
                        </button>
                    </div>

                    <div className={cx('notifList')}>
                        {loading ? (
                            <p className={cx('notifEmpty')}>{t('loading', 'Loading…', { defaultValue: 'Loading…' })}</p>
                        ) : recent.length === 0 ? (
                            <p className={cx('notifEmpty')}>{t('empty.description', 'There are no notifications to show in this view.')}</p>
                        ) : (
                            recent.map((item) => (
                                <button
                                    type="button"
                                    className={cx('notifItem', { unread: item.unread })}
                                    key={item.id}
                                    onClick={() => markRead(item.id)}
                                >
                                    <span className={cx('notificationIcon', `tone-${item.tone || 'info'}`)} aria-hidden="true">
                                        <i className={item.icon || 'fas fa-bell'} />
                                    </span>
                                    <span className={cx('notifBody')}>
                                        <strong>{item.title}</strong>
                                        <span>{item.detail}</span>
                                        <time>{item.date}</time>
                                    </span>
                                    {item.unread && <span className={cx('unreadDot')} aria-label={t('status.unread', 'Unread')} />}
                                </button>
                            ))
                        )}
                    </div>

                    <div className={cx('notifFooter')}>
                        <button type="button" className={cx('notifLink')} onClick={viewAll}>
                            {t('empty.showAll', 'Show all notifications')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
