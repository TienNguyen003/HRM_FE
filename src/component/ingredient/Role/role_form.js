import classNames from 'classnames/bind';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import sharedStyles from '../../hrm/hrm-pages.module.scss';
import styles from './role_form.module.scss';
import { apiFetch, apiUrl } from '../../../services/apiClient';
import { useAuth } from '../../../untils/AuthContext';
import { canonicalPermission, groupPermissions, hasSuperPermission, SUPER_PERMISSION } from '../../../untils/permissions';

const cx = classNames.bind(sharedStyles);
const sx = classNames.bind(styles);

/**
 * Permission options are loaded from GET /api/permission — the FE does not
 * hardcode a permission matrix or a role name. The BE canonicalises names to
 * `domain-action` before putting them in the token, so we display and submit
 * exactly what the catalogue returns.
 */
function RoleForm({ mode = 'create', name: roleName = '', onDone } = {}) {
    const { state, redirectLogin, refresh, permissionCatalog } = useAuth();
    const { t } = useTranslation(['permissions', 'translation']);

    const isEdit = mode === 'edit';
    const [name, setName] = useState(roleName);
    const [selected, setSelected] = useState(() => new Set());
    const [loading, setLoading] = useState(true);
    const [catalogLoading, setCatalogLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    // The current user's granted permissions (already canonicalised in AuthContext).
    const canGrantSuper = hasSuperPermission(state.account?.role?.permissions);

    // Keep a local copy so the form works even when AuthContext has not loaded
    // the catalogue yet (or in a standalone mount). The BE list is the only
    // source of truth for which permissions can be granted.
    const [localCatalog, setLocalCatalog] = useState(permissionCatalog || []);

    // Group the live catalogue by domain for rendering. ALL is handled by a
    // dedicated checkbox that only appears for super users.
    const groups = useMemo(() => groupPermissions(localCatalog), [localCatalog]);
    const allCodes = useMemo(() => groups.flatMap((group) => group.codes.map((code) => code.name)), [groups]);

    const loadCatalog = async () => {
        setCatalogLoading(true);
        try {
            const list = await apiFetch(apiUrl('permission'), {}, { toast: false });
            setLocalCatalog(Array.isArray(list) && list.length ? list : permissionCatalog);
        } catch {
            setLocalCatalog(permissionCatalog || []);
        } finally {
            setCatalogLoading(false);
        }
    };

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        loadCatalog();
        if (!isEdit || !roleName) {
            setLoading(false);
            return;
        }

        (async () => {
            setLoading(true);
            setLoadError('');
            try {
                const result = await apiFetch(apiUrl(`roles/role${`?name=${encodeURIComponent(roleName)}`}`), {}, { toast: false });
                setName(result?.name || roleName);
                const list = Array.isArray(result?.permissions) ? result.permissions : [];
                let values = list.map((item) => canonicalPermission(item)).filter(Boolean);
                // A legacy role whose only permission is ALL: only a super user
                // may keep/edit it. Others get an empty selection and the BE
                // will reject any attempt to re-add ALL.
                if (values.includes(SUPER_PERMISSION) && !canGrantSuper) values = [];
                else if (values.includes(SUPER_PERMISSION)) values = allCodes;
                setSelected(new Set(values));
            } catch (error) {
                if (Number(error?.status) === 403) {
                    toast.error(t('form.forbidden', 'Bạn không có quyền'));
                } else {
                    setLoadError(t('form.loadError'));
                }
            } finally {
                setLoading(false);
            }
        })();
    }, [state.isAuthenticated]);

    const isAllSelected = allCodes.length > 0 && allCodes.every((code) => selected.has(code));

    const toggle = (code) => {
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(code)) next.delete(code);
            else next.add(code);
            return next;
        });
    };

    const toggleAll = () => setSelected(isAllSelected ? new Set() : new Set(allCodes));

    const labelFor = (code) => {
        const name = code.name || code;
        const suffix = String(name).split('_').slice(-1)[0].toLowerCase();
        const translated = t(`actions.${suffix}`);
        return translated !== `actions.${suffix}` ? translated : (code.description || name);
    };

    const save = async (event) => {
        event.preventDefault();
        if (!name.trim()) {
            toast.error(t('form.nameRequired'));
            return;
        }
        // Admin role and ALL permission may only be assigned by a super user.
        // The BE enforces this with 403; we filter here so the request is never
        // sent with a forbidden value.
        const assigningAdminRole = name.trim().toUpperCase() === 'ADMIN';
        const assigningAll = selected.has(SUPER_PERMISSION);
        if ((assigningAdminRole || assigningAll) && !canGrantSuper) {
            toast.error(t('form.forbidden', 'Bạn không có quyền'));
            return;
        }

        setSaving(true);
        try {
            const values = isAllSelected ? [SUPER_PERMISSION] : [...selected].map((code) => canonicalPermission(code).toUpperCase());
            const url = isEdit
                ? apiUrl(`roles${`?name=${encodeURIComponent(name)}`}`)
                : apiUrl('roles');
            const result = await apiFetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(
                    isEdit
                        ? { des: name, permissions: values }
                        : { name: name.toUpperCase(), des: name, permissions: values },
                ),
            });
            if (result !== null) {
                toast.success(t(isEdit ? 'form.updated' : 'form.created'));
                if (isEdit) refresh(state.user);
                onDone?.();
            }
        } catch (error) {
            if (Number(error?.status) === 403) toast.error(t('form.forbidden', 'Bạn không có quyền'));
            else if (error?.code === 502 || error?.payload?.code === 502) toast.error(t('form.nameExisted'));
            else toast.error(error?.message || t('form.saveError'));
        } finally {
            setSaving(false);
        }
    };

    const visibleGroups = groups;

    return (
        <form className={cx('formGrid')} onSubmit={save}>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('form.name')}</span>
                <input
                    type="text"
                    value={name}
                    placeholder={t('form.namePlaceholder')}
                    readOnly={isEdit}
                    onChange={(event) => setName(event.target.value)}
                />
            </label>

            {canGrantSuper && (
                <div className={`${sx('permissionGroup')} ${cx('formFieldFull')}`}>
                    <label className={sx('permissionOption')}>
                        <input
                            type="checkbox"
                            checked={selected.has(SUPER_PERMISSION)}
                            onChange={() => toggle(SUPER_PERMISSION)}
                        />
                        {t('form.selectAll', 'ALL (super permission)')}
                    </label>
                    <p className={cx('formHint')}>{t('form.selected', { count: selected.size })}</p>
                </div>
            )}

            {loading || catalogLoading ? (
                <p className={cx('formHint', 'formFieldFull')}>{t('form.loadError')}</p>
            ) : (
                <div className={`${sx('permissionGroups')} ${cx('formFieldFull')}`}>
                    {visibleGroups.map((group) => (
                        <section className={sx('permissionGroup')} key={group.key}>
                            <h3 className={sx('permissionGroupTitle')}>{group.name}</h3>
                            <div className={sx('permissionGrid')}>
                                {group.codes.map((code) => (
                                    <label className={sx('permissionOption', { checked: selected.has(code.name) })} key={code.name}>
                                        <input type="checkbox" checked={selected.has(code.name)} onChange={() => toggle(code.name)} />
                                        {labelFor(code)}
                                    </label>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            )}

            {loadError && <p className={cx('formError', 'formFieldFull')}>{loadError}</p>}
            <div className={cx('formActions', 'formFieldFull')}>
                <button type="button" className={cx('btnSecondary')} onClick={() => onDone?.()}>{t('form.cancel')}</button>
                <button type="submit" className={cx('btnPrimary')} disabled={loading || catalogLoading || saving || Boolean(loadError)}>
                    {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    <i className="fas fa-floppy-disk" aria-hidden="true" />{t('form.save')}
                </button>
            </div>
        </form>
    );
}

export default RoleForm;
