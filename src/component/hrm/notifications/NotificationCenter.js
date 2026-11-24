import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

export default function NotificationCenter() {
    const { t } = useTranslation(['notifications', 'translation']);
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
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [t]);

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
            toast.error(t('toasts.updateError'));
        }
    };

    const markAllRead = async () => {
        try {
            await hrmService.markAllNotificationsRead();
            setItems((current) => current.map((item) => ({ ...item, unread: false })));
            toast.success(t('toasts.allRead'));
        } catch (allError) {
            toast.error(t('toasts.markAllError'));
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<button type="button" className={cx('btnSecondary')} onClick={markAllRead} disabled={!unreadCount}><i className="fas fa-check-double" aria-hidden="true" />{t('actions.markAllRead')}</button>} />
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}><div><h2>{t('center.title')}</h2><p>{t('center.unreadCount', { count: unreadCount })}</p></div><div className={cx('toolbarActions')}><button type="button" className={cx(filter === 'all' ? 'btnPrimary' : 'btnSecondary')} onClick={() => setFilter('all')}>{t('center.all')}</button><button type="button" className={cx(filter === 'unread' ? 'btnPrimary' : 'btnSecondary')} onClick={() => setFilter('unread')}>{t('center.unread')}</button></div></div>
                {loading ? <LoadingState rows={5} /> : error ? <ErrorState title={t('errors.loadTitle')} description={error} onRetry={loadNotifications} /> : filteredItems.length === 0 ? <EmptyState title={t('empty.title')} description={t('empty.description')} icon="fas fa-bell-slash" action={filter === 'unread' ? <button type="button" className={cx('btnSecondary')} onClick={() => setFilter('all')}>{t('empty.showAll')}</button> : null} /> : <NotificationList items={filteredItems} onRead={markRead} />}
            </section>
        </div>
    );
}

function NotificationList({ items, onRead }) {
    const { t } = useTranslation(['notifications', 'translation']);
    // Group values come from the service data and drive the filtering below,
    // so they stay raw; only the heading text is translated.
    const groups = ['Today', 'Yesterday', 'Earlier'];
    const groupLabels = { Today: t('groups.today'), Yesterday: t('groups.yesterday'), Earlier: t('groups.earlier') };
    return <div className={cx('notificationGroups')}>{groups.map((group) => { const groupItems = items.filter((item) => item.group === group); if (!groupItems.length) return null; return <section key={group}><h2 className={cx('notificationGroup')}>{groupLabels[group] || group}</h2><div className={cx('notificationList')}>{groupItems.map((item) => <button type="button" className={cx('notificationRow', { unread: item.unread })} key={item.id} onClick={() => onRead(item.id)} aria-label={item.title}><span className={cx('notificationIcon', `tone-${item.tone}`)}><i className={item.icon} aria-hidden="true" /></span><span className={cx('notificationBody')}><strong>{item.title}</strong><span>{item.detail}</span><time>{item.date}</time></span><StatusBadge status={item.unread ? 'Pending' : 'Archived'}>{item.unread ? t('status.unread') : t('status.read')}</StatusBadge>{item.unread && <span className={cx('unreadDot')} aria-label={t('status.unread')} />}</button>)}</div></section>; })}</div>;
}
