import classNames from 'classnames/bind';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { apiFetch, apiUrl } from '../../../services/apiClient';
import { useAuth } from '../../../untils/AuthContext';
import { PageHeader } from '../../hrm/common/ui';

const cx = classNames.bind(styles);

function Create({ itemId, mode, inModal = false, onDone } = {}) {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['holidays', 'translation']);

    const path = window.location.pathname.replace('/holidays/day_off/edit/', '');
    const isEdit = mode ? mode === 'edit' : !String(path).includes('/holidays/day_off/create');
    const recordId = itemId != null ? String(itemId) : path;

    const [form, setForm] = useState({ nameDay: '', timeDay: '' });
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    const permissions = state.account?.role?.permissions ?? [];

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'LEAV_ADD', true);
        if (!isEdit) return;

        (async () => {
            setLoading(true);
            setLoadError('');
            try {
                const record = await apiFetch(apiUrl(`day_off_categories/day?dayOffId=${encodeURIComponent(recordId)}`), { method: 'GET' });
                setForm({
                    nameDay: record?.nameDay || '',
                    timeDay: record?.timeDay ?? '',
                });
            } catch {
                setLoadError(t('form.loadError'));
            } finally {
                setLoading(false);
            }
        })();
    }, [state.isAuthenticated, state.loading]);

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const save = async (event) => {
        event.preventDefault();
        if (!form.nameDay.trim()) return toast.error(t('form.nameRequired'));
        if (form.timeDay === '' || Number.isNaN(Number(form.timeDay))) return toast.error(t('form.hoursRequired'));

        setSaving(true);
        try {
            const url = isEdit ? apiUrl(`day_off_categories?dayOffId=${encodeURIComponent(recordId)}`) : apiUrl('day_off_categories');
            await apiFetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify({ nameDay: form.nameDay, timeDay: Number(form.timeDay) }),
            });
            toast.success(t(isEdit ? 'form.updatedCategory' : 'form.createdCategory'));
            window.dispatchEvent(new CustomEvent('hrm:leave-types-changed'));
            if (!inModal) setForm({ nameDay: '', timeDay: '' });
            onDone?.();
        } catch {
            toast.error(t('form.saveError'));
        } finally {
            setSaving(false);
        }
    };

    const formContent = (
        <form className={cx('formGrid')} onSubmit={save}>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('form.nameCategory')}</span>
                <input type="text" value={form.nameDay} onChange={(event) => update('nameDay', event.target.value)} />
            </label>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('form.hours')}</span>
                <input type="number" min="0" step="0.5" value={form.timeDay} onChange={(event) => update('timeDay', event.target.value)} />
            </label>
            {loadError && <p className={cx('formError', 'formFieldFull')}>{loadError}</p>}
            <div className={cx('formActions', 'formFieldFull')}>
                <button type="button" className={cx('btnSecondary')} onClick={() => (inModal ? onDone?.() : window.history.back())}>{t('form.cancel')}</button>
                <button type="submit" className={cx('btnPrimary')} disabled={loading || saving || Boolean(loadError)}>
                    {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    <i className="fas fa-floppy-disk" aria-hidden="true" />{t('form.save')}
                </button>
            </div>
        </form>
    );

    if (inModal) return formContent;

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow={t('eyebrow')} title={t(isEdit ? 'form.editCategory' : 'form.newCategory')} description={t('form.categorySubtitle')} />
            <section className={cx('section')}>
                {loading ? <p className={cx('formHint')}>{t('form.categorySubtitle')}</p> : formContent}
            </section>
        </div>
    );
}

export default Create;
