import classNames from 'classnames/bind';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';
import { LoadingState, PageHeader } from '../../hrm/common/ui';

const cx = classNames.bind(styles);

const emptyForm = { name: '', address: '', email: '', phone: '' };

export default function Create({ itemId, mode, inModal = false, onDone } = {}) {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['offices', 'translation']);

    const legacyPath = window.location.pathname.replace('/offices/edit/', '');
    const isCreate = mode ? mode === 'create' : String(legacyPath).includes('/offices/create');
    const recordId = itemId != null ? String(itemId) : legacyPath;

    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(!isCreate);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        (async () => {
            await checkRole(state.account?.role?.permissions || [], 'OFF_ADD', false);
            if (isCreate) {
                setForm(emptyForm);
                setLoading(false);
                return;
            }
            try {
                const response = await fetch(`${BASE_URL}offices/office?officeId=${encodeURIComponent(recordId)}`, {
                    headers: { Authorization: `Bearer ${state.user}` },
                });
                const data = await response.json();
                if (data.code !== 303) throw new Error('LOAD_FAILED');
                setForm({
                    name: data.result.name || '',
                    address: data.result.address || '',
                    email: data.result.email || '',
                    phone: data.result.phone || '',
                });
            } catch (error) {
                setLoadError(error.message || t('errors.officeNotFound', 'Không thể tải văn phòng'));
            } finally {
                setLoading(false);
            }
        })();
    }, [state.isAuthenticated, state.loading, isCreate, recordId]);

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const save = async (event) => {
        event.preventDefault();
        if (!form.name.trim()) return toast.error(t('common.nameRequired'));
        setSaving(true);
        try {
            const url = isCreate
                ? `${BASE_URL}offices`
                : `${BASE_URL}offices?officeId=${encodeURIComponent(recordId)}`;
            const response = await fetch(url, {
                method: isCreate ? 'POST' : 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify(form),
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error(data.message || 'SAVE_FAILED');
            toast.success(t('common.success'));
            if (isCreate && !inModal) setForm(emptyForm);
            onDone?.();
        } catch (error) {
            toast.error(error.message || t('common.saveError', 'Lưu không thành công'));
        } finally {
            setSaving(false);
        }
    };

    const formContent = (
        <form className={cx('formGrid')} onSubmit={save}>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('officeForm.name')}</span>
                <input type="text" value={form.name} onChange={(event) => update('name', event.target.value)} />
            </label>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('officeForm.address')}</span>
                <input type="text" value={form.address} onChange={(event) => update('address', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('officeForm.email')}</span>
                <input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('officeForm.phone')}</span>
                <input type="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} />
            </label>
            {loadError && <p className={cx('formError', 'formFieldFull')}>{loadError}</p>}
            <div className={cx('formActions', 'formFieldFull')}>
                <button type="button" className={cx('btnSecondary')} onClick={() => (inModal ? onDone?.() : window.history.back())}>
                    {t('common.exit')}
                </button>
                <button type="submit" className={cx('btnPrimary')} disabled={loading || saving || Boolean(loadError)}>
                    {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    {t(isCreate ? 'common.create' : 'common.save')}
                </button>
            </div>
        </form>
    );

    if (inModal) return formContent;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('officeForm.title')}
                title={t(isCreate ? 'officeForm.create' : 'officeForm.edit')}
                description={t('offices.namePlaceholder')}
            />
            <section className={cx('section')}>
                {loading ? <LoadingState rows={5} /> : formContent}
            </section>
        </div>
    );
}
