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

const today = () => new Date().toISOString().split('T')[0];

function ContractForm({ itemId, mode, onDone } = {}) {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['contracts', 'translation']);

    const path = window.location.pathname.replace('/users/contracts/edit/', '');
    const isEdit = mode ? mode === 'edit' : !String(path).includes('/users/contracts/create');
    const recordId = itemId != null ? String(itemId) : path;

    const [users, setUsers] = useState([]);
    const [form, setForm] = useState({ employeeId: '', hire_date: today(), dismissal_date: '', urlFile: '', linkFile: '' });
    const [fileName, setFileName] = useState('');
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [loadError, setLoadError] = useState('');

    const permissions = state.account?.role?.permissions ?? [];
    const roleName = state.account?.role?.name ?? '';

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'CONT_ADD', true);
        (async () => {
            setLoading(true);
            setLoadError('');
            try {
                const list = roleName && isSelfScoped()
                    ? [await getUser(state.user, state.account.id)].filter(Boolean)
                    : (await getAllUser(state.user)) || [];
                setUsers(list);

                if (isEdit) {
                    const response = await fetch(`${BASE_URL}contracts/contracts?contractsId=${encodeURIComponent(recordId)}`, {
                        method: 'GET',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                    });
                    const data = await response.json();
                    if (data.code !== 303) throw new Error('LOAD_FAILED');
                    const record = data.result || {};
                    setForm({
                        employeeId: record.employee?.id ?? '',
                        hire_date: record.hire_date || today(),
                        dismissal_date: record.dismissal_date || '',
                        urlFile: record.urlFile || '',
                        linkFile: record.linkFile || '',
                    });
                    setFileName(record.urlFile || '');
                }
            } catch {
                setLoadError(t('form.loadError'));
            } finally {
                setLoading(false);
            }
        })();
    }, [state.isAuthenticated, state.loading]);

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const uploadFile = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const body = new FormData();
            body.append('file', file);
            body.append('upload_preset', 'cgklkmau');
            const response = await fetch('https://api.cloudinary.com/v1_1/dwn20guz0/auto/upload', { method: 'POST', body });
            const data = await response.json();
            if (!data.url) throw new Error('UPLOAD_FAILED');
            setForm((current) => ({ ...current, urlFile: file.name, linkFile: data.url }));
            setFileName(file.name);
            toast.success(t('form.uploaded'));
        } catch {
            toast.error(t('form.uploadError'));
        } finally {
            setUploading(false);
        }
    };

    const save = async (event) => {
        event.preventDefault();
        if (!form.employeeId) return toast.error(t('form.employeeRequired'));
        if (!form.hire_date) return toast.error(t('form.startRequired'));
        if (form.dismissal_date && form.dismissal_date <= form.hire_date) return toast.error(t('form.invalidRange'));

        setSaving(true);
        try {
            const url = isEdit ? `${BASE_URL}contracts?contractsId=${encodeURIComponent(recordId)}` : `${BASE_URL}contracts`;
            const response = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify({
                    urlFile: form.urlFile,
                    employeeId: form.employeeId,
                    linkFile: form.linkFile,
                    hire_date: form.hire_date,
                    dismissal_date: form.dismissal_date || null,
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
                <span>{t('form.start')}</span>
                <input type="date" value={form.hire_date} onChange={(event) => update('hire_date', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('form.end')}</span>
                <input type="date" value={form.dismissal_date} onChange={(event) => update('dismissal_date', event.target.value)} />
            </label>
            <div className={cx('formField', 'formFieldFull')}>
                <span>{t('form.attachment')}</span>
                <label className={cx('btnSecondary', 'btnSm')} style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
                    <i className="fas fa-paperclip" aria-hidden="true" />
                    {uploading ? t('form.uploading') : fileName || t('form.chooseFile')}
                    <input type="file" hidden onChange={uploadFile} />
                </label>
                {form.linkFile && <a href={form.linkFile} target="_blank" rel="noreferrer" className={cx('formHint')}>{form.urlFile}</a>}
            </div>
            {loadError && <p className={cx('formError', 'formFieldFull')}>{loadError}</p>}
            <div className={cx('formActions', 'formFieldFull')}>
                <button type="button" className={cx('btnSecondary')} onClick={() => onDone?.()}>{t('form.cancel')}</button>
                <button type="submit" className={cx('btnPrimary')} disabled={loading || saving || uploading || Boolean(loadError)}>
                    {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    <i className="fas fa-floppy-disk" aria-hidden="true" />{t('form.save')}
                </button>
            </div>
        </form>
    );

    return formContent;
}

export default ContractForm;
