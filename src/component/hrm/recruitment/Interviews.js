import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, SearchField, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import { InterviewForm } from './RecruitmentForms';

const cx = classNames.bind(styles);

const emptyInterview = { candidateId: '', date: '', time: '10:00', duration: 60, mode: 'Google Meet', interviewer: '', status: 'Scheduled' };

const errorMessage = (error, fallback) => error?.beMessage || error?.message || fallback;

/**
 * Interviews are embedded inside each candidate's detail response (there is no
 * standalone GET /interviews endpoint). Load all candidates first, then fetch
 * each detail in parallel to flatten the interviews into one schedule.
 */
export default function Interviews() {
    const { state, redirectLogin, hasPermission } = useAuth();
    const { t } = useTranslation(['recruitment', 'translation']);
    const [rows, setRows] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyInterview);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [confirm, setConfirm] = useState(null);

    const canAdd = hasPermission(['REC_ADD']);
    const canEdit = hasPermission(['REC_EDIT']);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const data = await hrmService.getCandidates();
            const list = Array.isArray(data) ? data : data?.items || data?.candidates || [];
            setCandidates(list);
            const details = await Promise.all(list.map((candidate) => hrmService.getCandidateById(candidate.id).catch(() => null)));
            const flat = details.flatMap((detail) => (detail?.interviews || []).map((interview) => ({
                ...interview,
                candidateId: detail.id,
                candidateName: detail.name,
                role: detail.role,
            })));
            flat.sort((a, b) => `${a.date || ''}${a.time || ''}`.localeCompare(`${b.date || ''}${b.time || ''}`));
            setRows(flat);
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

    const visible = rows.filter((row) => {
        const query = search.trim().toLowerCase();
        return !query || [row.candidateName, row.role, row.interviewer, row.mode, row.date].some((value) => String(value || '').toLowerCase().includes(query));
    });

    const openCreate = () => {
        setEditing(null);
        setForm({ ...emptyInterview, candidateId: candidates[0]?.id || '' });
        setFormError('');
        setFormOpen(true);
    };

    const openEdit = (row) => {
        setEditing(row.id);
        setForm({
            candidateId: row.candidateId || '',
            date: row.date || '',
            time: row.time || '',
            duration: row.duration ?? 60,
            mode: row.mode || 'Google Meet',
            interviewer: row.interviewer || '',
            status: row.status || 'Scheduled',
        });
        setFormError('');
        setFormOpen(true);
    };

    const save = async (event) => {
        event.preventDefault();
        if (!form.candidateId) {
            setFormError(t('validation.candidateRequired'));
            return;
        }
        if (!form.date) {
            setFormError(t('validation.dateRequired'));
            return;
        }
        setSubmitting(true);
        setFormError('');
        try {
            if (editing) await hrmService.updateInterview(editing, form);
            else await hrmService.scheduleInterview(form);
            toast.success(t(editing ? 'toasts.interviewUpdated' : 'toasts.interviewScheduled'));
            setFormOpen(false);
            await load();
        } catch (error) {
            setFormError(errorMessage(error, t(editing ? 'errors.updateInterview' : 'errors.scheduleInterview')));
        } finally {
            setSubmitting(false);
        }
    };

    const runConfirm = async () => {
        if (!confirm) return;
        setSubmitting(true);
        try {
            await hrmService.cancelInterview(confirm.id);
            toast.success(t('toasts.interviewCancelled'));
            setConfirm(null);
            await load();
        } catch (error) {
            toast.error(errorMessage(error, t('errors.cancelInterview')));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('sections.interviews.title')}
                description={t('sections.interviews.description')}
                actions={canAdd ? <button type="button" className={cx('btnPrimary')} onClick={openCreate}><i className="fas fa-plus" aria-hidden="true" />{t('actions.scheduleInterview')}</button> : null}
            />
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('sections.interviews.title')}</h2><p>{t('sections.interviews.description')}</p></div>
                    <SearchField value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} />
                </div>
                {loading ? <LoadingState rows={5} /> : loadError ? <ErrorState title={t('states.loadError')} description={loadError} onRetry={load} /> : visible.length === 0 ? (
                    <EmptyState title={t('states.noInterviewsList')} description={t('states.noInterviewsListDescription')} icon="fas fa-calendar-day" />
                ) : (
                    <div className={cx('dataTableWrap')}>
                        <table className={cx('dataTable')}>
                            <thead><tr>
                                <th>{t('columns.candidate')}</th><th>{t('columns.date')}</th><th>{t('columns.time')}</th>
                                <th>{t('columns.duration')}</th><th>{t('columns.mode')}</th><th>{t('columns.interviewer')}</th>
                                <th>{t('columns.status')}</th><th>{t('columns.actions')}</th>
                            </tr></thead>
                            <tbody>
                                {visible.map((row) => (
                                    <tr key={row.id}>
                                        <td><strong>{row.candidateName || row.candidateId}</strong><div className={cx('formHint')}>{row.role || ''}</div></td>
                                        <td>{row.date}</td>
                                        <td>{row.time || '—'}</td>
                                        <td>{row.duration ?? 60}</td>
                                        <td>{row.mode || '—'}</td>
                                        <td>{row.interviewer || '—'}</td>
                                        <td><StatusBadge status={row.status} /></td>
                                        <td>
                                            <div className={cx('tableActions')}>
                                                {canEdit && row.status !== 'Cancelled' && <button type="button" className={cx('tableAction')} onClick={() => openEdit(row)} aria-label={t('aria.edit', { name: row.candidateName })} title={t('actions.edit')}><i className="fas fa-pen" aria-hidden="true" /></button>}
                                                {canEdit && row.status !== 'Cancelled' && <button type="button" className={cx('tableAction', 'dangerAction')} onClick={() => setConfirm({ id: row.id, name: row.candidateName, date: row.date, time: row.time })} aria-label={t('aria.cancel', { name: row.candidateName })} title={t('actions.cancelInterview')}><i className="fas fa-xmark" aria-hidden="true" /></button>}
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
                title={t(editing ? 'modals.editInterview.title' : 'modals.scheduleInterview.title')}
                description={t(editing ? 'modals.editInterview.description' : 'modals.scheduleInterview.description')}
                onClose={() => setFormOpen(false)}
                size="lg"
                footer={<>
                    <button type="button" className={cx('btnSecondary')} onClick={() => setFormOpen(false)} disabled={submitting}>{t('actions.cancel')}</button>
                    <button type="submit" form="interview-form" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}{t(editing ? 'actions.save' : 'actions.schedule')}</button>
                </>}
            >
                <form id="interview-form" onSubmit={save}>
                    {!editing && (
                        <label className={cx('formField', 'formFieldFull')}>
                            <span>{t('columns.candidate')} *</span>
                            <select
                                name="candidateId"
                                value={form.candidateId}
                                onChange={(event) => setForm((current) => ({ ...current, candidateId: event.target.value }))}
                                aria-invalid={formError && !form.candidateId ? 'true' : undefined}
                            >
                                <option value="">{t('validation.candidateRequired')}</option>
                                {candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.role || candidate.id}</option>)}
                            </select>
                            {formError && !form.candidateId ? <small className={cx('formError')}>{formError}</small> : null}
                        </label>
                    )}
                    <InterviewForm form={form} setForm={setForm} errors={formError && form.candidateId ? { date: formError } : {}} />
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(confirm)}
                title={t('modals.cancelInterview.title')}
                message={t('modals.cancelInterview.description', { date: confirm?.date || '', time: confirm?.time || '' })}
                confirmLabel={t('actions.cancelInterview')}
                tone="danger"
                loading={submitting}
                onConfirm={runConfirm}
                onClose={() => setConfirm(null)}
            />
        </div>
    );
}
