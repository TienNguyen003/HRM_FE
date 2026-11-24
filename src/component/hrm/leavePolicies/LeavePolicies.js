import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);
const emptyForm = { leaveType: '', daysPerYear: 0, carryOver: 0, accrual: 'Yearly', status: 'Active' };

export default function LeavePolicies() {
    const { t } = useTranslation(['leavePolicies', 'translation']);
    const { state, redirectLogin } = useAuth();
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
            setItems(await hrmService.getLeavePolicies());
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
            await hrmService.createLeavePolicy(form);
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
            <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" />{t('actions.newPolicy')}</button>} />
            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.total.label')} value={items.length} detail={t('metrics.total.detail')} icon="fas fa-scale-balanced" />
            </div>
            <section className={cx('section')}>
                {items.length === 0 ? <EmptyState title={t('states.emptyTitle')} description={t('states.emptyDescription')} icon="fas fa-scale-balanced" /> : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>{t('columns.leaveType')}</th><th>{t('columns.daysPerYear')}</th><th>{t('columns.carryOver')}</th><th>{t('columns.accrual')}</th><th>{t('columns.status')}</th></tr></thead>
                                <tbody>
                                    {items.map((item) => (
                                        <tr key={item.id}><td>{item.leaveType}</td><td>{item.daysPerYear}</td><td>{item.carryOver}</td><td>{item.accrual}</td><td><StatusBadge status={item.status} /></td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className={cx('cardList', 'mobileOnly')}>
                            {items.map((item) => (
                                <article className={cx('entityCard')} key={item.id}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.leaveType}</strong>
                                            <span>{t('cards.accrualLabel', { accrual: item.accrual })}</span>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('cards.daysPerYear')}</dt><dd>{item.daysPerYear}</dd></div>
                                        <div><dt>{t('cards.carryOver')}</dt><dd>{item.carryOver}</dd></div>
                                    </dl>
                                </article>
                            ))}
                        </div>
                    </>
                )}
            </section>
            <Modal open={modalOpen} title={t('form.title')} onClose={() => setModalOpen(false)}>
                <form onSubmit={submit} className={cx('formGrid')}>
                    <label className={cx('formField')}><span>{t('form.leaveType')}</span><input name="leaveType" value={form.leaveType} onChange={(e) => setForm((c) => ({ ...c, leaveType: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.daysPerYear')}</span><input type="number" name="daysPerYear" value={form.daysPerYear} onChange={(e) => setForm((c) => ({ ...c, daysPerYear: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.carryOver')}</span><input type="number" name="carryOver" value={form.carryOver} onChange={(e) => setForm((c) => ({ ...c, carryOver: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.accrual')}</span><LibrarySelect name="accrual" value={form.accrual} onChange={(e) => setForm((c) => ({ ...c, accrual: e.target.value }))}><option value="Yearly">{t('accrualOptions.yearly')}</option><option value="Monthly">{t('accrualOptions.monthly')}</option><option value="On demand">{t('accrualOptions.onDemand')}</option></LibrarySelect></label>
                    <div className={cx('formActions')}><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" />}{t('actions.create')}</button></div>
                </form>
            </Modal>
        </div>
    );
}