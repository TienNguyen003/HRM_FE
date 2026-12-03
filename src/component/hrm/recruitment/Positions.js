import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, SearchField, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import { PositionForm } from './RecruitmentForms';

const cx = classNames.bind(styles);

const initialPosition = {
    title: '', slug: '', department: '', location: 'Ho Chi Minh City', type: 'Full-time', status: 'Open',
    openings: 1, description: '', published: true, featured: false, deadline: '', salary: '', experience: '',
    responsibilities: [], requirements: [], benefits: [],
};

const toForm = (position) => ({
    ...initialPosition,
    ...position,
    openings: position?.openings ?? 1,
    responsibilities: Array.isArray(position?.responsibilities) ? position.responsibilities : [],
    requirements: Array.isArray(position?.requirements) ? position.requirements : [],
    benefits: Array.isArray(position?.benefits) ? position.benefits : [],
});

/** BE validation messages (400/404) are surfaced inline; fallback when absent. */
const errorMessage = (error, fallback) => error?.beMessage || error?.message || fallback;

export default function Positions() {
    const { state, redirectLogin, hasPermission } = useAuth();
    const { t } = useTranslation(['recruitment', 'translation']);
    const [positions, setPositions] = useState([]);
    const [options, setOptions] = useState({ departments: [], locations: [], employmentTypes: [] });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState(null);
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState(initialPosition);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [confirm, setConfirm] = useState(null);

    const canAdd = hasPermission(['REC_ADD']);
    const canEdit = hasPermission(['REC_EDIT']);
    const canDelete = hasPermission(['REC_DELETE']);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const [data, filters] = await Promise.all([hrmService.getPositions(), hrmService.getFilterOptions()]);
            const list = Array.isArray(data) ? data : data?.items || data?.positions || [];
            setPositions(list);
            setOptions({
                departments: filters?.departments || [],
                locations: filters?.locations || [],
                employmentTypes: filters?.employmentTypes || [],
            });
        } catch (error) {
            setLoadError(t('states.loadError'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, state.isAuthenticated, redirectLogin]);

    const visible = positions.filter((position) => {
        const query = search.trim().toLowerCase();
        if (!query) return true;
        return [position.title, position.department, position.location, position.slug].some((value) => String(value || '').toLowerCase().includes(query));
    });

    const openCreate = () => {
        setEditing(null);
        setForm({ ...initialPosition, department: Array.isArray(options.departments) ? (options.departments[0]?.name || options.departments[0] || '') : '' });
        setFormError('');
        setFormOpen(true);
    };

    const openEdit = (position) => {
        setEditing(position.id);
        setForm(toForm(position));
        setFormError('');
        setFormOpen(true);
    };

    const save = async (event) => {
        event.preventDefault();
        if (!String(form.title || '').trim()) {
            setFormError(t('validation.positionTitleRequired'));
            return;
        }
        if (!String(form.description || '').trim()) {
            setFormError(t('validation.descriptionRequired'));
            return;
        }
        setSubmitting(true);
        setFormError('');
        try {
            if (editing) await hrmService.updatePosition(editing, form);
            else await hrmService.createPosition(form);
            toast.success(t(editing ? 'toasts.positionUpdated' : 'toasts.positionCreated'));
            setFormOpen(false);
            setEditing(null);
            await load();
        } catch (error) {
            setFormError(errorMessage(error, t(editing ? 'errors.updatePosition' : 'errors.createPosition')));
        } finally {
            setSubmitting(false);
        }
    };

    const runConfirm = async () => {
        if (!confirm) return;
        setSubmitting(true);
        try {
            if (confirm.type === 'delete') {
                await hrmService.deletePosition(confirm.id);
                toast.success(t('toasts.positionDeleted'));
            } else {
                await hrmService.closePosition(confirm.id);
                toast.success(t('toasts.positionClosed'));
            }
            setConfirm(null);
            await load();
        } catch (error) {
            toast.error(errorMessage(error, t(confirm.type === 'delete' ? 'errors.deletePosition' : 'errors.closePosition')));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('sections.positions.title')}
                description={t('sections.positions.description')}
                actions={canAdd ? <button type="button" className={cx('btnPrimary')} onClick={openCreate}><i className="fas fa-plus" aria-hidden="true" />{t('actions.createPosition')}</button> : null}
            />
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('sections.positions.title')}</h2><p>{t('sections.positions.description')}</p></div>
                    <SearchField value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} />
                </div>
                {loading ? <LoadingState rows={5} /> : loadError ? <ErrorState title={t('states.loadError')} description={loadError} onRetry={load} /> : visible.length === 0 ? (
                    <EmptyState title={t('states.noPositions')} description={t('states.noPositionsDescription')} icon="fas fa-briefcase" />
                ) : (
                    <div className={cx('dataTableWrap')}>
                        <table className={cx('dataTable')}>
                            <thead><tr>
                                <th>{t('columns.position')}</th><th>{t('columns.department')}</th><th>{t('columns.location')}</th>
                                <th>{t('columns.type')}</th><th>{t('columns.openings')}</th><th>{t('columns.deadline')}</th>
                                <th>{t('columns.status')}</th><th>{t('columns.actions')}</th>
                            </tr></thead>
                            <tbody>
                                {visible.map((position) => (
                                    <tr key={position.id}>
                                        <td><strong>{position.title}</strong><div className={cx('formHint')}>{position.id}{position.slug ? ` · ${position.slug}` : ''}</div></td>
                                        <td>{position.department || '—'}</td>
                                        <td>{position.location || '—'}</td>
                                        <td>{position.type || '—'}</td>
                                        <td>{position.openings ?? 1}</td>
                                        <td>{position.deadline || '—'}</td>
                                        <td><StatusBadge status={position.status}>{t(`statuses.${String(position.status || '').toLowerCase()}`, { defaultValue: position.status })}</StatusBadge></td>
                                        <td>
                                            <div className={cx('tableActions')}>
                                                {canEdit && <button type="button" className={cx('tableAction')} onClick={() => openEdit(position)} aria-label={t('aria.edit', { name: position.title })} title={t('actions.edit')}><i className="fas fa-pen" aria-hidden="true" /></button>}
                                                {canEdit && position.status !== 'Closed' && <button type="button" className={cx('tableAction', 'dangerAction')} onClick={() => setConfirm({ type: 'close', id: position.id, name: position.title })} aria-label={t('aria.close', { name: position.title })} title={t('actions.close')}><i className="fas fa-xmark" aria-hidden="true" /></button>}
                                                {canDelete && <button type="button" className={cx('tableAction', 'dangerAction')} onClick={() => setConfirm({ type: 'delete', id: position.id, name: position.title })} aria-label={t('aria.delete', { name: position.title })} title={t('actions.delete')}><i className="fas fa-trash" aria-hidden="true" /></button>}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <Modal
                open={formOpen}
                title={t(editing ? 'modals.editPosition.title' : 'modals.createPosition.title')}
                description={t(editing ? 'modals.editPosition.description' : 'modals.createPosition.description', { title: form.title })}
                onClose={() => setFormOpen(false)}
                size="lg"
                footer={<>
                    <button type="button" className={cx('btnSecondary')} onClick={() => setFormOpen(false)} disabled={submitting}>{t('actions.cancel')}</button>
                    <button type="submit" form="position-form" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}{t('actions.save')}</button>
                </>}
            >
                <form id="position-form" onSubmit={save}>
                    <PositionForm form={form} setForm={setForm} options={options} errors={formError ? { title: formError } : {}} />
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(confirm)}
                title={t(confirm?.type === 'delete' ? 'modals.deletePosition.title' : 'modals.closePosition.title')}
                message={t(confirm?.type === 'delete' ? 'modals.deletePosition.description' : 'modals.closePosition.description', { title: confirm?.name || '' })}
                confirmLabel={t(confirm?.type === 'delete' ? 'actions.delete' : 'actions.close')}
                loading={submitting}
                onConfirm={runConfirm}
                onClose={() => setConfirm(null)}
            />
        </div>
    );
}
