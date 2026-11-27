import classNames from 'classnames/bind';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { getAllUser, getUser } from '../ingredient';
import { useAuth } from '../../../untils/AuthContext';
import { PageHeader } from '../../hrm/common/ui';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

const nowDate = () => new Date().toISOString().split('T')[0];
const nowTime = () => new Date().toLocaleTimeString('vi-VN');

function Create({ itemId, mode, inModal = false, onDone } = {}) {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['checkIn', 'translation']);

    // Modal callers pass an explicit mode/id; standalone routes still derive
    // them from the URL so existing /checks/create and /checks/edit/:id links work.
    const path = window.location.pathname.replace('/checks/edit/', '');
    const isEdit = mode ? mode === 'edit' : !String(path).includes('/checks/create');
    const recordId = itemId != null ? String(itemId) : path;

    const [users, setUsers] = useState([]);
    const [form, setForm] = useState({ employeeId: '', date: nowDate(), time: nowTime(), reason: '' });
    const [location, setLocation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    const roleName = state.account?.role?.name ?? '';
    const permissions = state.account?.role?.permissions ?? [];

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        (async () => {
            checkRole(permissions, isEdit ? 'ATTD_EDIT' : 'ATTD_ADD', true);
            setLoading(true);
            setLoadError('');
            try {
                const list = roleName && isSelfScoped()
                    ? [await getUser(state.user, state.account.id)].filter(Boolean)
                    : (await getAllUser(state.user)) || [];
                setUsers(list);

                if (isEdit) {
                    const response = await fetch(`${BASE_URL}checks/time?id=${encodeURIComponent(recordId)}`, {
                        method: 'GET',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                    });
                    const data = await response.json();
                    if (data.code !== 303) throw new Error('LOAD_FAILED');
                    const record = data.result || {};
                    setForm({
                        employeeId: record.employee?.id ?? '',
                        date: record.date || nowDate(),
                        time: record.time || nowTime(),
                        reason: record.reason || '',
                    });
                }
            } catch {
                setLoadError(t('form.loadError'));
            } finally {
                setLoading(false);
            }
        })();

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
                () => setLocation(null),
            );
        } else {
            setLocation(null);
        }
    }, [state.isAuthenticated, state.loading]);

    const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const save = async (event) => {
        event.preventDefault();
        if (!form.employeeId) {
            toast.error(t('form.selectEmployee'));
            return;
        }
        // Attendance is only accepted from the configured office location.
        if (!location || location.latitude !== 21.233664 || location.longitude !== 105.938944) {
            toast.error(t('form.locationMissing'));
            return;
        }

        setSaving(true);
        try {
            const url = isEdit ? `${BASE_URL}checks?id=${encodeURIComponent(recordId)}` : `${BASE_URL}checks`;
            const response = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify({
                    time: form.time,
                    date: form.date,
                    reason: form.reason,
                    employeeId: form.employeeId,
                }),
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('SAVE_FAILED');
            toast.success(t(isEdit ? 'form.updated' : 'form.created'));
            if (!inModal) {
                setForm({ employeeId: '', date: nowDate(), time: nowTime(), reason: '' });
            }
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
                <span>{t('form.employee')}</span>
                <LibrarySelect
                    value={form.employeeId}
                    placeholder={t('form.selectEmployee')}
                    onChange={(event) => updateForm('employeeId', event.target.value)}
                >
                    <option value="">{t('form.selectEmployee')}</option>
                    {users.map((item) => (
                        <option key={item.id} value={item.employee?.id}>
                            {item.employee?.name}
                        </option>
                    ))}
                </LibrarySelect>
            </label>
            <label className={cx('formField')}>
                <span>{t('form.date')}</span>
                <input type="date" value={form.date} onChange={(event) => updateForm('date', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('form.time')}</span>
                <input type="text" value={form.time} onChange={(event) => updateForm('time', event.target.value)} />
            </label>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('form.note')}</span>
                <textarea rows={4} value={form.reason} placeholder={t('form.notePlaceholder')} onChange={(event) => updateForm('reason', event.target.value)} />
            </label>
            <p className={cx('formHint', 'formFieldFull')}>
                <i className={location ? 'fas fa-location-dot' : 'fas fa-triangle-exclamation'} aria-hidden="true" />
                {location ? t('form.locationReady') : t('form.locationMissing')}
            </p>
            {loadError && <p className={cx('formError', 'formFieldFull')}>{loadError}</p>}
            <div className={cx('formActions', 'formFieldFull')}>
                {inModal ? (
                    <button type="button" className={cx('btnSecondary')} onClick={() => onDone?.()}>{t('form.cancel')}</button>
                ) : (
                    <button type="button" className={cx('btnSecondary')} onClick={() => window.history.back()}>{t('form.cancel')}</button>
                )}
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
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t(isEdit ? 'form.titleEdit' : 'form.titleCreate')}
                description={t('form.subtitle')}
            />
            <section className={cx('section')}>
                {loading ? <p className={cx('formHint')}>{t('form.subtitle')}</p> : formContent}
            </section>
        </div>
    );
}

export default Create;
