import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);
const emptyForm = { name: '', startTime: '08:00', endTime: '17:00', days: 'Mon-Fri', department: 'Engineering', status: 'Active' };

export default function ShiftScheduling() {
    const { state, redirectLogin } = useAuth();
    const { t } = useTranslation(['shifts', 'translation']);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [submitting, setSubmitting] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setItems(await hrmService.getShiftSchedules());
        } catch {
            setError(t('states.loadError'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        if (!state.isAuthenticated) { redirectLogin(); return; }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const submit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        try {
            await hrmService.createShiftSchedule(form);
            toast.success(t('toasts.created'));
            setModalOpen(false);
            setForm(emptyForm);
            await load();
        } catch {
            toast.error(t('toasts.createError'));
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <div className={cx('hrmPage')}><PageHeader eyebrow={t('eyebrow')} title={t('title')} /><section className={cx('section')}><LoadingState rows={6} /></section></div>;
    if (error) return <div className={cx('hrmPage')}><PageHeader eyebrow={t('eyebrow')} title={t('title')} /><section className={cx('section')}><ErrorState title={t('states.loadErrorTitle')} description={error} onRetry={load} /></section></div>;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" />{t('actions.newShift')}</button>} />
            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.total.label')} value={items.length} detail={t('metrics.total.detail')} icon="fas fa-calendar-week" />
            </div>
            <section className={cx('section')}>
                {items.length === 0 ? <EmptyState title={t('states.emptyTitle')} description={t('states.emptyDescription')} icon="fas fa-calendar-week" /> : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>{t('columns.name')}</th><th>{t('columns.start')}</th><th>{t('columns.end')}</th><th>{t('columns.days')}</th><th>{t('columns.department')}</th><th>{t('columns.status')}</th></tr></thead>
                                <tbody>
                                    {items.map((item) => (
                                        <tr key={item.id}><td>{item.name}</td><td>{item.startTime}</td><td>{item.endTime}</td><td>{item.days}</td><td>{item.department}</td><td><StatusBadge status={item.status} /></td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className={cx('cardList', 'mobileOnly')}>
                            {items.map((item) => (
                                <article className={cx('entityCard')} key={item.id}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.name}</strong>
                                            <span>{item.department}</span>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('cards.hours')}</dt><dd>{item.startTime} – {item.endTime}</dd></div>
                                        <div><dt>{t('cards.days')}</dt><dd>{item.days}</dd></div>
                                    </dl>
                                </article>
                            ))}
                        </div>
                    </>
                )}
            </section>
            <Modal open={modalOpen} title={t('form.title')} onClose={() => setModalOpen(false)}>
                <form onSubmit={submit} className={cx('formGrid')}>
                    <label className={cx('formField')}><span>{t('form.name')}</span><input name="name" value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.startTime')}</span><input type="time" name="startTime" value={form.startTime} onChange={(e) => setForm((c) => ({ ...c, startTime: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.endTime')}</span><input type="time" name="endTime" value={form.endTime} onChange={(e) => setForm((c) => ({ ...c, endTime: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.days')}</span><input name="days" value={form.days} onChange={(e) => setForm((c) => ({ ...c, days: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.department')}</span><input name="department" value={form.department} onChange={(e) => setForm((c) => ({ ...c, department: e.target.value }))} /></label>
                    <div className={cx('formActions')}><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" />}{t('actions.create')}</button></div>
                </form>
            </Modal>
        </div>
    );
}