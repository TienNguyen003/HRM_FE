import classNames from 'classnames/bind';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { formatter, getAdvances } from '../ingredient';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, StatusBadge } from '../../hrm/common/ui';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

const statusTone = { 0: 'Pending', 1: 'Approved', 2: 'Rejected', 3: 'Cancelled' };

function ApprovalForm({ itemId, onDone } = {}) {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['advances', 'translation']);

    const path = window.location.pathname.replace('/advances/approvals/edit/', '');
    const recordId = itemId != null ? String(itemId) : path;

    const [record, setRecord] = useState(null);
    const [status, setStatus] = useState('1');
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const permissions = state.account?.role?.permissions ?? [];

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'ADV_APPROVALS', true);
        (async () => {
            setLoading(true);
            try {
                const result = await getAdvances(recordId, state.user);
                setRecord(result && result.employee ? result : null);
            } catch {
                setRecord(null);
            } finally {
                setLoading(false);
            }
        })();
    }, [state.isAuthenticated, state.loading]);

    const submit = async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
            const response = await fetch(`${BASE_URL}advances/approvals?advaceId=${encodeURIComponent(recordId)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
                body: JSON.stringify({ approvedBy: state.account?.employee?.name || '', status }),
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('SAVE_FAILED');
            toast.success(t('form.approved'));
            onDone?.();
        } catch {
            toast.error(t('form.saveError'));
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <p className={cx('formHint')}>{t('approvalsSubtitle')}</p>;

    if (!record) return (
        <EmptyState
            title={t('form.notFound')}
            description={t('form.notFoundDescription')}
            icon="fas fa-hand-holding-dollar"
            action={<button type="button" className={cx('btnSecondary')} onClick={() => onDone?.()}>{t('form.close')}</button>}
        />
    );

    const isPending = Number(record.status) === 0;

    return (
        <form className={cx('formGrid')} onSubmit={submit}>
            <div className={cx('infoGrid', 'formFieldFull')}>
                <div><span>{t('columns.employee')}</span><strong>{record.employee?.name}</strong></div>
                <div><span>{t('columns.money')}</span><strong>{formatter.format(record.money || 0)}</strong></div>
                <div><span>{t('columns.requestTime')}</span><strong>{String(record.requestTime || '').slice(0, 16).replace('T', ' ')}</strong></div>
                <div>
                    <span>{t('columns.status')}</span>
                    <strong><StatusBadge status={statusTone[record.status] || 'Pending'}>{t(`statuses.${record.status ?? 0}`)}</StatusBadge></strong>
                </div>
                <div><span>{t('columns.approvedBy')}</span><strong>{record.approvedBy || '—'}</strong></div>
            </div>
            <label className={cx('formField', 'formFieldFull')}>
                <span>{t('form.note')}</span>
                <p className={cx('formHint')}>{record.note || '—'}</p>
            </label>
            <label className={cx('formField')}>
                <span>{t('form.status')}</span>
                <LibrarySelect value={status} disabled={!isPending} onChange={(event) => setStatus(event.target.value)}>
                    <option value="1">{t('form.approve')}</option>
                    <option value="2">{t('form.reject')}</option>
                    <option value="3">{t('form.cancel')}</option>
                </LibrarySelect>
            </label>
            <label className={cx('formField')}>
                <span>{t('form.comment')}</span>
                <textarea rows={3} value={comment} placeholder={t('form.commentPlaceholder')} onChange={(event) => setComment(event.target.value)} disabled={!isPending} />
            </label>
            <div className={cx('formActions', 'formFieldFull')}>
                <button type="button" className={cx('btnSecondary')} onClick={() => onDone?.()}>{t('form.close')}</button>
                <button type="submit" className={cx('btnPrimary')} disabled={saving || !isPending}>
                    {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    <i className="fas fa-floppy-disk" aria-hidden="true" />{t('form.save')}
                </button>
            </div>
        </form>
    );
}

export default ApprovalForm;
