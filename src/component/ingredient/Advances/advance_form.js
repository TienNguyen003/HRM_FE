import classNames from 'classnames/bind';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { getAllUser, getAdvances, getUser } from '../ingredient';
import { useAuth } from '../../../untils/AuthContext';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

function AdvanceForm({ itemId, mode, onDone } = {}) {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['advances', 'translation']);

    const path = window.location.pathname.replace('/advances/edit/', '');
    const isEdit = mode ? mode === 'edit' : !String(path).includes('/advances/create');
    const recordId = itemId != null ? String(itemId) : path;

    const [users, setUsers] = useState([]);
    const [form, setForm] = useState({ employeeId: '', money: '', note: '' });
    const [status, setStatus] = useState(0);
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    const permissions = state.account?.role?.permissions ?? [];
    const roleName = state.account?.role?.name ?? '';

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'ADV_ADD', true);
        (async () => {
            setLoading(true);
            setLoadError('');
            try {
                const list = roleName && isSelfScoped()
                    ? [await getUser(state.user, state.account.id)].filter(Boolean)
                    : (await getAllUser(state.user)) || [];
                setUsers(list);

                if (isEdit) {
                    const record = await getAdvances(recordId, state.user);
                    if (!record?.employee?.id) throw new Error('LOAD_FAILED');
                    setStatus(record.status ?? 0);
                    setForm({
                        employeeId: record.employee.id,
                        money: String(record.money ?? ''),
                        note: record.note || '',
                    });
                }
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
        if (!form.employeeId) return toast.error(t('form.employeeRequired'));
        if (!String(form.money).trim()) return toast.error(t('form.moneyRequired'));
        if (!/^[0-9]+$/.test(String(form.money))) return toast.error(t('form.moneyInvalid'));
        if (isEdit && Number(status) !== 0) return;

        setSaving(true);
        try {
            const url = isEdit ? `${BASE_URL}advances?advaceId=${encodeURIComponent(recordId)}` : `${BASE_URL}advances`;
            const response = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify({ money: Number(form.money), note: form.note, employeeId: form.employeeId }),
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('SAVE_FAILED');
            toast.success(t(isEdit ? 'form.updated' : 'form.created'));
            onDone?.();
        } catch {
            toast.error(t('form.saveError'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className={cx('formGrid')} onSubmit={save}>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('form.employee')}</span>
                <LibrarySelect value={form.employeeId} placeholder={t('form.selectEmployee')} onChange={(event) => update('employeeId', event.target.value)}>
                    <option value="">{t('form.selectEmployee')}</option>
                    {users.map((item) => (
                        <option key={item.id} value={item.employee?.id}>{item.employee?.name}</option>
                    ))}
                </LibrarySelect>
            </label>
            <label className={cx('formField')}>
                <span>{t('form.money')}</span>
                <input type="text" value={form.money} placeholder={t('form.moneyPlaceholder')} onChange={(event) => update('money', event.target.value)} disabled={isEdit && Number(status) !== 0} />
            </label>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('form.note')}</span>
                <textarea rows={4} value={form.note} placeholder={t('form.notePlaceholder')} onChange={(event) => update('note', event.target.value)} />
            </label>
            {loadError && <p className={cx('formError', 'formFieldFull')}>{loadError}</p>}
            <div className={cx('formActions', 'formFieldFull')}>
                <button type="button" className={cx('btnSecondary')} onClick={() => onDone?.()}>{t('form.cancel')}</button>
                <button type="submit" className={cx('btnPrimary')} disabled={loading || saving || Boolean(loadError) || (isEdit && Number(status) !== 0)}>
                    {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    <i className="fas fa-floppy-disk" aria-hidden="true" />{t('form.save')}
                </button>
            </div>
        </form>
    );
}

export default AdvanceForm;
