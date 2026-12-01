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
const emptyForm = { name: '', type: 'Insurance', provider: '', coverage: '', status: 'Active' };

const TYPE_VALUES = ['Insurance', 'Allowance', 'Wellness'];
const typeKey = { Insurance: 'insurance', Allowance: 'allowance', Wellness: 'wellness' };

export default function Benefits() {
    const { t } = useTranslation(['benefits', 'translation']);
    const typeLabel = (type) => t(`types.${typeKey[type] || 'insurance'}`, { defaultValue: type });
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
            setItems(await hrmService.getBenefits());
        } catch {
            setError(t('errors.load'));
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
            await hrmService.createBenefit(form);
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
    if (error) return <div className={cx('hrmPage')}><PageHeader eyebrow={t('eyebrow')} title={t('title')} /><section className={cx('section')}><ErrorState title={t('errors.loadTitle')} description={error} onRetry={load} /></section></div>;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" />{t('actions.new')}</button>} />
            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.total')} value={items.length} detail={t('metrics.totalDetail')} icon="fas fa-heart-pulse" />
            </div>
            <section className={cx('section')}>
                {items.length === 0 ? <EmptyState title={t('empty.title')} description={t('empty.description')} icon="fas fa-heart-pulse" /> : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>{t('columns.name')}</th><th>{t('columns.type')}</th><th>{t('columns.provider')}</th><th>{t('columns.coverage')}</th><th>{t('columns.status')}</th></tr></thead>
                                <tbody>
                                    {items.map((item) => (
                                        <tr key={item.id}><td>{item.name}</td><td>{typeLabel(item.type)}</td><td>{item.provider}</td><td>{item.coverage}</td><td><StatusBadge status={item.status} /></td></tr>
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
                                            <span>{typeLabel(item.type)} · {item.provider}</span>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </div>
                                    <dl className={cx('entityCardMeta')}>
                                        <div><dt>{t('columns.coverage')}</dt><dd>{item.coverage}</dd></div>
                                    </dl>
                                </article>
                            ))}
                        </div>
                    </>
                )}
            </section>
            <Modal open={modalOpen} title={t('modal.title')} onClose={() => setModalOpen(false)}>
                <form onSubmit={submit} className={cx('formGrid')}>
                    <label className={cx('formField')}><span>{t('form.name')}</span><input name="name" value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.type')}</span><LibrarySelect name="type" value={form.type} onChange={(e) => setForm((c) => ({ ...c, type: e.target.value }))}>{TYPE_VALUES.map((type) => <option key={type} value={type}>{typeLabel(type)}</option>)}</LibrarySelect></label>
                    <label className={cx('formField')}><span>{t('form.provider')}</span><input name="provider" value={form.provider} onChange={(e) => setForm((c) => ({ ...c, provider: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.coverage')}</span><input name="coverage" value={form.coverage} onChange={(e) => setForm((c) => ({ ...c, coverage: e.target.value }))} /></label>
                    <div className={cx('formActions')}><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" />}{t('actions.create')}</button></div>
                </form>
            </Modal>
        </div>
    );
}
