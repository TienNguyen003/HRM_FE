import classNames from 'classnames/bind';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';
import { PageHeader } from '../../hrm/common/ui';

const cx = classNames.bind(styles);

const today = () => new Date().toISOString().split('T')[0];

function Create({ itemId, mode, inModal = false, onDone } = {}) {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['holidays', 'translation']);

    const path = window.location.pathname.replace('/holidays/edit/', '');
    const isEdit = mode ? mode === 'edit' : !String(path).includes('/holidays/create');
    const recordId = itemId != null ? String(itemId) : path;

    const [form, setForm] = useState({ name: '', startTime: today(), endTime: today() });
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    const permissions = state.account?.role?.permissions ?? [];

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'HOLI_ADD', true);
        if (!isEdit) return;

        (async () => {
            setLoading(true);
            setLoadError('');
            try {
                const response = await fetch(`${BASE_URL}holidays/day?holidayId=${encodeURIComponent(recordId)}`, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                });
                const data = await response.json();
                if (data.code !== 303) throw new Error('LOAD_FAILED');
                setForm({
                    name: data.result?.name || '',
                    startTime: data.result?.startTime || today(),
                    endTime: data.result?.endTime || today(),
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
        if (!form.name.trim()) return toast.error(t('form.nameRequired'));
        if (!form.startTime) return toast.error(t('form.startRequired'));
        if (!form.endTime) return toast.error(t('form.endRequired'));
        if (form.endTime <= form.startTime) return toast.error(t('form.invalidRange'));

        const totalTime = (new Date(form.endTime) - new Date(form.startTime)) / (1000 * 3600);
        setSaving(true);
        try {
            const url = isEdit ? `${BASE_URL}holidays?holidayId=${encodeURIComponent(recordId)}` : `${BASE_URL}holidays`;
            const response = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify({ name: form.name, startTime: form.startTime, endTime: form.endTime, totalTime }),
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('SAVE_FAILED');
            toast.success(t(isEdit ? 'form.updatedHoliday' : 'form.createdHoliday'));
            if (!inModal) setForm({ name: '', startTime: today(), endTime: today() });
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
                <span>{t('form.nameHoliday')}</span>
                <input type="text" value={form.name} onChange={(event) => update('name', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('form.startDate')}</span>
                <input type="date" value={form.startTime} onChange={(event) => update('startTime', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('form.endDate')}</span>
                <input type="date" value={form.endTime} onChange={(event) => update('endTime', event.target.value)} />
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
            <PageHeader eyebrow={t('eyebrow')} title={t(isEdit ? 'form.editHoliday' : 'form.newHoliday')} description={t('form.holidaySubtitle')} />
            <section className={cx('section')}>
                {loading ? <p className={cx('formHint')}>{t('form.holidaySubtitle')}</p> : formContent}
            </section>
        </div>
    );
}

export default Create;
