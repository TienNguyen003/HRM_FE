import classNames from 'classnames/bind';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';
import { LoadingState, PageHeader } from '../../hrm/common/ui';

const cx = classNames.bind(styles);

const emptyForm = { officeId: '', name: '', shortName: '' };

export default function Create({ itemId, mode, inModal = false, onDone } = {}) {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['offices', 'translation']);

    const legacyPath = window.location.pathname.replace('/offices/structures/edit/', '');
    const isCreate = mode ? mode === 'create' : String(legacyPath).includes('/offices/structures/create');
    const recordId = itemId != null ? String(itemId) : legacyPath;

    const [form, setForm] = useState(emptyForm);
    const [offices, setOffices] = useState([]);
    const [loading, setLoading] = useState(!isCreate);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        (async () => {
            await checkRole(state.account?.role?.permissions || [], 'COMP_ADD', false);
            try {
                const response = await fetch(`${BASE_URL}offices/ofc`, {
                    headers: { Authorization: `Bearer ${state.user}` },
                });
                const data = await response.json();
                if (data.code === 303) setOffices(Array.isArray(data.result) ? data.result : []);
            } catch (error) {
                setLoadError(error.message || t('errors.load', 'Không thể tải danh sách văn phòng'));
            }

            if (isCreate) {
                setForm(emptyForm);
                setLoading(false);
                return;
            }
            try {
                const response = await fetch(`${BASE_URL}structures/department?departmentId=${encodeURIComponent(recordId)}`, {
                    headers: { Authorization: `Bearer ${state.user}` },
                });
                const data = await response.json();
                if (data.code !== 303) throw new Error('LOAD_FAILED');
                setForm({
                    officeId: data.result.officeI?.id ?? '',
                    name: data.result.name || '',
                    shortName: data.result.shortName || '',
                });
            } catch (error) {
                setLoadError(error.message || t('errors.detailLoad', 'Không thể tải phòng ban'));
            } finally {
                setLoading(false);
            }
        })();
    }, [state.isAuthenticated, state.loading, isCreate, recordId]);

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const save = async (event) => {
        event.preventDefault();
        if (!String(form.officeId)) return toast.error(t('common.required', 'Vui lòng chọn văn phòng'));
        if (!form.name.trim()) return toast.error(t('common.nameRequired'));
        if (!form.shortName.trim()) return toast.error(t('common.nameRequired'));
        setSaving(true);
        try {
            const url = isCreate
                ? `${BASE_URL}structures`
                : `${BASE_URL}structures?departmentId=${encodeURIComponent(recordId)}`;
            const response = await fetch(url, {
                method: isCreate ? 'POST' : 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify({ name: form.name, officeId: form.officeId, shortName: form.shortName }),
            });
            const data = await response.json();
            if (data.code === 'DEPARTMENT_EXISTED') throw new Error(t('errors.departmentExisted'));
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

    const officeOptions = useMemo(
        () => offices.map((office) => ({ value: String(office.id), label: office.name || ` office #${office.id}` })),
        [offices],
    );

    const formContent = (
        <form className={cx('formGrid')} onSubmit={save}>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('structureForm.parent')}</span>
                <LibrarySelect
                    options={officeOptions}
                    value={String(form.officeId ?? '')}
                    onChange={(event) => update('officeId', event.target.value)}
                    placeholder={t('structureForm.parentPlaceholder')}
                    isSearchable
                />
                {officeOptions.length === 0 && <small className={cx('formHint')}>{t('errors.load', 'Không thể tải danh sách văn phòng')}</small>}
            </label>
            <label className={cx('formField')}>
                <span>{t('structureForm.name')}</span>
                <input type="text" value={form.name} onChange={(event) => update('name', event.target.value)} />
            </label>
            <label className={cx('formField')}>
                <span>{t('structureForm.shortName')}</span>
                <input type="text" value={form.shortName} onChange={(event) => update('shortName', event.target.value)} />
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
                eyebrow={t('structureForm.title')}
                title={t(isCreate ? 'structureForm.create' : 'structureForm.edit')}
                description={t('structures.namePlaceholder')}
            />
            <section className={cx('section')}>
                {loading ? <LoadingState rows={5} /> : formContent}
            </section>
        </div>
    );
}
