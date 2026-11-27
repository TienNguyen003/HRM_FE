import classNames from 'classnames/bind';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../../config/config';
import { getAllUser, getUser } from '../../ingredient';
import { useAuth } from '../../../../untils/AuthContext';
import LibrarySelect from '../../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

const numberRegex = /[0-9]/;
const specialRegex = /^[a-zA-Z0-9\s]*$/;
const normalizeName = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ð/g, 'd')
    .replace(/Ð/g, 'D');

function BankAccountForm({ itemId, mode, onDone } = {}) {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['bankAccounts', 'translation']);

    const path = window.location.pathname.replace('/users/bank_account/edit/', '');
    const isEdit = mode ? mode === 'edit' : !String(path).includes('/users/bank_account/create');
    const recordId = itemId != null ? String(itemId) : path;

    const [users, setUsers] = useState([]);
    const [form, setForm] = useState({ employeeId: '', nameBank: '', owner: '', numberBank: '', priority: '1' });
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
        checkRole(permissions, 'BANK_ADD', true);
        (async () => {
            setLoading(true);
            setLoadError('');
            try {
                const list = roleName && isSelfScoped()
                    ? [await getUser(state.user, state.account.id)].filter(Boolean)
                    : (await getAllUser(state.user)) || [];
                setUsers(list);

                if (isEdit) {
                    const response = await fetch(`${BASE_URL}bank_accounts/bank?id=${encodeURIComponent(recordId)}`, {
                        method: 'GET',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                    });
                    const data = await response.json();
                    if (data.code !== 303) throw new Error('LOAD_FAILED');
                    const record = data.result || {};
                    setForm({
                        employeeId: record.employee?.id ?? '',
                        nameBank: record.nameBank || '',
                        owner: record.owner || '',
                        numberBank: record.numberBank || '',
                        priority: String(record.priority ?? '1'),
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
        const owner = normalizeName(form.owner);
        if (!form.employeeId) return toast.error(t('form.employeeRequired'));
        if (!form.nameBank.trim() || numberRegex.test(form.nameBank) || !specialRegex.test(form.nameBank)) return toast.error(t('form.bankNameInvalid'));
        if (!owner || numberRegex.test(owner) || !specialRegex.test(owner)) return toast.error(t('form.ownerInvalid'));
        if (!form.numberBank.trim() || !numberRegex.test(form.numberBank) || form.numberBank.includes(' ')) return toast.error(t('form.numberInvalid'));

        setSaving(true);
        try {
            const url = isEdit ? `${BASE_URL}bank_accounts?id=${encodeURIComponent(recordId)}` : `${BASE_URL}bank_accounts`;
            const response = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify({
                    nameBank: form.nameBank,
                    owner,
                    numberBank: form.numberBank,
                    priority: form.priority,
                    employeeId: Number(form.employeeId),
                }),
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

    const formContent = (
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
                <span>{t('form.bankName')}</span>
                <input type="text" value={form.nameBank} placeholder={t('form.bankNamePlaceholder')} onChange={(event) => update('nameBank', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('form.owner')}</span>
                <input type="text" value={form.owner} placeholder={t('form.ownerPlaceholder')} onChange={(event) => update('owner', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('form.number')}</span>
                <input type="text" value={form.numberBank} placeholder={t('form.numberPlaceholder')} onChange={(event) => update('numberBank', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('form.priority')}</span>
                <LibrarySelect value={form.priority} onChange={(event) => update('priority', event.target.value)}>
                    {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}</option>)}
                </LibrarySelect>
            </label>
            {loadError && <p className={cx('formError', 'formFieldFull')}>{loadError}</p>}
            <div className={cx('formActions', 'formFieldFull')}>
                <button type="button" className={cx('btnSecondary')} onClick={() => onDone?.()}>{t('form.cancel')}</button>
                <button type="submit" className={cx('btnPrimary')} disabled={loading || saving || Boolean(loadError)}>
                    {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    <i className="fas fa-floppy-disk" aria-hidden="true" />{t('form.save')}
                </button>
            </div>
        </form>
    );

    return formContent;
}

export default BankAccountForm;
