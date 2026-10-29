import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

export default function NotificationCenter() {
    const { state, redirectLogin } = useAuth();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('all');

    const loadNotifications = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setItems(await hrmService.getNotifications());
        } catch (loadError) {
            setError('Unable to load notifications. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        loadNotifications();
    }, [loadNotifications, state.isAuthenticated, redirectLogin]);

    const filteredItems = useMemo(() => filter === 'unread' ? items.filter((item) => item.unread) : items, [filter, items]);
    const unreadCount = items.filter((item) => item.unread).length;

    const markRead = async (id) => {
        try {
            await hrmService.markNotificationRead(id);
            setItems((current) => current.map((item) => item.id === id ? { ...item, unread: false } : item));
        } catch (readError) {
            toast.error('Unable to update this notification.');
        }
    };

    const markAllRead = async () => {
        try {
            await hrmService.markAllNotificationsRead();
            setItems((current) => current.map((item) => ({ ...item, unread: false })));
            toast.success('All notifications marked as read.');
        } catch (allError) {
            toast.error('Unable to mark notifications as read.');
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow="Workspace updates" title="Notifications" description="Stay on top of requests, people changes and work that needs attention." actions={<button type="button" className={cx('btnSecondary')} onClick={markAllRead} disabled={!unreadCount}><i className="fas fa-check-double" aria-hidden="true" />Mark all as read</button>} />
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}><div><h2>Notification center</h2><p>{unreadCount} unread updates</p></div><div className={cx('toolbarActions')}><button type="button" className={cx(filter === 'all' ? 'btnPrimary' : 'btnSecondary')} onClick={() => setFilter('all')}>All</button><button type="button" className={cx(filter === 'unread' ? 'btnPrimary' : 'btnSecondary')} onClick={() => setFilter('unread')}>Unread</button></div></div>
                {loading ? <LoadingState rows={5} /> : error ? <ErrorState title="Unable to load notifications" description={error} onRetry={loadNotifications} /> : filteredItems.length === 0 ? <EmptyState title="You are all caught up" description="There are no notifications to show in this view." icon="fas fa-bell-slash" action={filter === 'unread' ? <button type="button" className={cx('btnSecondary')} onClick={() => setFilter('all')}>Show all notifications</button> : null} /> : <NotificationList items={filteredItems} onRead={markRead} />}
            </section>
        </div>
    );
}

function NotificationList({ items, onRead }) {
    const groups = ['Today', 'Yesterday', 'Earlier'];
    return <div className={cx('notificationGroups')}>{groups.map((group) => { const groupItems = items.filter((item) => item.group === group); if (!groupItems.length) return null; return <section key={group}><h2 className={cx('notificationGroup')}>{group}</h2><div className={cx('notificationList')}>{groupItems.map((item) => <button type="button" className={cx('notificationRow', { unread: item.unread })} key={item.id} onClick={() => onRead(item.id)} aria-label={item.title}><span className={cx('notificationIcon', `tone-${item.tone}`)}><i className={item.icon} aria-hidden="true" /></span><span className={cx('notificationBody')}><strong>{item.title}</strong><span>{item.detail}</span><time>{item.date}</time></span><StatusBadge status={item.unread ? 'Pending' : 'Archived'}>{item.unread ? 'Unread' : 'Read'}</StatusBadge>{item.unread && <span className={cx('unreadDot')} aria-label="Unread" />}</button>)}</div></section>; })}</div>;
}
