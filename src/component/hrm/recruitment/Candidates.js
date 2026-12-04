import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { Avatar, ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, SearchField, StatusBadge } from '../common/ui';
import LibrarySelect from '../common/LibrarySelect.js';
import styles from '../hrm-pages.module.scss';
import { CandidateForm, optionValue } from './RecruitmentForms';

const cx = classNames.bind(styles);

const fallbackStages = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];

const initialCandidate = {
    name: '', initials: '', role: '', stage: 'Applied', applied: '', location: '', rating: '',
    email: '', phone: '', experience: '', source: '', attributes: {},
};

const toForm = (candidate) => ({ ...initialCandidate, ...candidate, attributes: candidate?.attributes || {} });

const errorMessage = (error, fallback) => error?.beMessage || error?.message || fallback;

const stageLabel = (t, stage) => t(`stages.${String(stage || '').toLowerCase()}`, { defaultValue: stage });

export default function Candidates() {
    const { state, redirectLogin, hasPermission } = useAuth();
    const { t } = useTranslation(['recruitment', 'translation']);
    const [candidates, setCandidates] = useState([]);
    const [stages, setStages] = useState(fallbackStages);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [search, setSearch] = useState('');
    const [stageFilter, setStageFilter] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(initialCandidate);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const canAdd = hasPermission(['REC_ADD']);
    const canEdit = hasPermission(['REC_EDIT']);
    const canDelete = hasPermission(['REC_DELETE']);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const [data, filters] = await Promise.all([hrmService.getCandidates(), hrmService.getFilterOptions()]);
            const list = Array.isArray(data) ? data : data?.items || data?.candidates || [];
            setCandidates(list);
            const fromBe = filters?.recruitmentStages || filters?.stages || [];
            if (fromBe.length) setStages(fromBe.map(optionValue));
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

    const visible = candidates.filter((candidate) => {
        const query = search.trim().toLowerCase();
        const matchesQuery = !query || [candidate.name, candidate.role, candidate.stage, candidate.email, candidate.location].some((value) => String(value || '').toLowerCase().includes(query));
        return matchesQuery && (!stageFilter || candidate.stage === stageFilter);
    });

    const openCreate = () => {
        setEditing(null);
        setForm(initialCandidate);
        setFormError('');
        setFormOpen(true);
    };

    const openEdit = (candidate) => {
        setEditing(candidate.id);
        setForm(toForm(candidate));
        setFormError('');
        setFormOpen(true);
    };

    const save = async (event) => {
        event.preventDefault();
        if (!String(form.name || '').trim()) {
            setFormError(t('validation.nameRequired'));
            return;
        }
        setSubmitting(true);
        setFormError('');
        try {
            if (editing) await hrmService.updateCandidate(editing, form);
            else await hrmService.createCandidate(form);
            toast.success(t(editing ? 'toasts.candidateUpdated' : 'toasts.candidateCreated'));
            setFormOpen(false);
            await load();
        } catch (error) {
            setFormError(errorMessage(error, t(editing ? 'errors.updateCandidate' : 'errors.createCandidate')));
        } finally {
            setSubmitting(false);
        }
    };

    const changeStage = async (id, stage) => {
        try {
            await hrmService.updateCandidateStage(id, stage);
            setCandidates((current) => current.map((candidate) => candidate.id === id ? { ...candidate, stage } : candidate));
            toast.success(t('toasts.stageUpdated'));
        } catch (error) {
            toast.error(errorMessage(error, t('toasts.moveFailed')));
        }
    };

    const openDetail = async (id) => {
        setDetailLoading(true);
        setDetail(null);
        try {
            // Interviews are embedded in the detail response.
            setDetail(await hrmService.getCandidateById(id));
        } catch (error) {
            toast.error(errorMessage(error, t('toasts.candidateLoadFailed')));
        } finally {
            setDetailLoading(false);
        }
    };

    const runConfirm = async () => {
        if (!confirm) return;
        setSubmitting(true);
        try {
            await hrmService.deleteCandidate(confirm.id);
            toast.success(t('toasts.candidateDeleted'));
            setConfirm(null);
            if (detail?.id === confirm.id) setDetail(null);
            await load();
        } catch (error) {
            toast.error(errorMessage(error, t('errors.deleteCandidate')));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('sections.candidates.title')}
                description={t('sections.candidates.description')}
                actions={canAdd ? <button type="button" className={cx('btnPrimary')} onClick={openCreate}><i className="fas fa-plus" aria-hidden="true" />{t('actions.createCandidate')}</button> : null}
            />
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('sections.candidates.title')}</h2><p>{t('sections.candidates.description')}</p></div>
                    <div className={cx('headerFilters')}>
                        <label className={cx('formField')}>
                            <span>{t('columns.stage')}</span>
                            <LibrarySelect name="stage" value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}>
                                <option value="">{t('stages.all', { defaultValue: 'All' })}</option>
                                {stages.map((stage) => <option key={stage} value={stage}>{stageLabel(t, stage)}</option>)}
                            </LibrarySelect>
                        </label>
                        <SearchField value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} />
                    </div>
                </div>
                {loading ? <LoadingState rows={5} /> : loadError ? <ErrorState title={t('states.loadError')} description={loadError} onRetry={load} /> : visible.length === 0 ? (
                    <EmptyState title={t('states.noCandidatesList')} description={t('states.noCandidatesListDescription')} icon="fas fa-users" />
                ) : (
                    <div className={cx('dataTableWrap')}>
                        <table className={cx('dataTable')}>
                            <thead><tr>
                                <th>{t('columns.name')}</th><th>{t('columns.role')}</th><th>{t('columns.stage')}</th>
                                <th>{t('columns.applied')}</th><th>{t('columns.location')}</th><th>{t('columns.rating')}</th>
                                <th>{t('columns.source')}</th><th>{t('columns.actions')}</th>
                            </tr></thead>
                            <tbody>
                                {visible.map((candidate) => (
                                    <tr key={candidate.id}>
                                        <td>
                                            <div className={cx('personCell')}>
                                                <Avatar initials={candidate.initials} name={candidate.name} size="sm" tone="primary" />
                                                <div className={cx('personName')}><strong>{candidate.name}</strong><span>{candidate.id}</span></div>
                                            </div>
                                        </td>
                                        <td>{candidate.role || '—'}</td>
                                        <td>
                                            {canEdit ? (
                                                <LibrarySelect className={cx('stageSelect')} value={candidate.stage} onChange={(event) => changeStage(candidate.id, event.target.value)} aria-label={t('aria.move', { name: candidate.name })}>
                                                    {stages.map((stage) => <option key={stage} value={stage}>{stageLabel(t, stage)}</option>)}
                                                </LibrarySelect>
                                            ) : <StatusBadge status={candidate.stage}>{stageLabel(t, candidate.stage)}</StatusBadge>}
                                        </td>
                                        <td>{candidate.applied || '—'}</td>
                                        <td>{candidate.location || '—'}</td>
                                        <td>{candidate.rating ?? '—'}</td>
                                        <td>{candidate.source || '—'}</td>
                                        <td>
                                            <div className={cx('tableActions')}>
                                                <button type="button" className={cx('tableAction')} onClick={() => openDetail(candidate.id)} aria-label={t('aria.viewDetails', { name: candidate.name })} title={t('actions.view')}><i className="fas fa-eye" aria-hidden="true" /></button>
                                                {canEdit && <button type="button" className={cx('tableAction')} onClick={() => openEdit(candidate)} aria-label={t('aria.edit', { name: candidate.name })} title={t('actions.edit')}><i className="fas fa-pen" aria-hidden="true" /></button>}
                                                {canDelete && <button type="button" className={cx('tableAction', 'dangerAction')} onClick={() => setConfirm({ id: candidate.id, name: candidate.name })} aria-label={t('aria.delete', { name: candidate.name })} title={t('actions.delete')}><i className="fas fa-trash" aria-hidden="true" /></button>}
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
                title={t(editing ? 'modals.editCandidate.title' : 'modals.createCandidate.title')}
                description={t(editing ? 'modals.editCandidate.description' : 'modals.createCandidate.description', { name: form.name })}
                onClose={() => setFormOpen(false)}
                size="lg"
                footer={<>
                    <button type="button" className={cx('btnSecondary')} onClick={() => setFormOpen(false)} disabled={submitting}>{t('actions.cancel')}</button>
                    <button type="submit" form="candidate-form" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}{t('actions.save')}</button>
                </>}
            >
                <form id="candidate-form" onSubmit={save}>
                    <CandidateForm form={form} setForm={setForm} stages={stages} errors={formError ? { name: formError } : {}} />
                </form>
            </Modal>

            <Modal
                open={Boolean(detail) || detailLoading}
                size="lg"
                title={detail?.name || t('modals.candidateDetails.title')}
                description={detail ? t('modals.candidateDetails.description', { role: detail.role, date: detail.applied }) : t('modals.candidateDetails.loading')}
                onClose={() => setDetail(null)}
            >
                {detailLoading || !detail ? <LoadingState rows={5} /> : (
                    <>
                        <div className={cx('candidateHero')}>
                            <Avatar initials={detail.initials} name={detail.name} size="lg" tone="primary" />
                            <div className={cx('candidateHeroText')}>
                                <strong>{detail.name}</strong>
                                <span>{detail.role}</span>
                                <small>{t('candidate.heroMeta', { location: detail.location, experience: detail.experience })}</small>
                            </div>
                            <StatusBadge status={detail.stage}>{stageLabel(t, detail.stage)}</StatusBadge>
                        </div>
                        <div className={cx('infoGrid')}>
                            {[
                                [t('labels.email'), detail.email],
                                [t('labels.phone'), detail.phone],
                                [t('labels.source'), detail.source],
                                [t('labels.rating'), detail.rating !== undefined ? `${detail.rating}/5` : '—'],
                            ].map(([label, value]) => <div className={cx('infoItem')} key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}
                        </div>
                        <h3 className={cx('infoSectionTitle')}>{t('candidate.stageHistory')}</h3>
                        <ul className={cx('activityList')}>
                            {(detail.stageHistory || []).map((step, index) => (
                                <li className={cx('activityItem')} key={`${step.stage}-${index}`}>
                                    <span className={cx('activityIcon', 'tone-info')}><i className="fas fa-circle-arrow-right" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}><strong>{stageLabel(t, step.stage)}</strong><time>{step.date}</time></div>
                                </li>
                            ))}
                            {!detail.stageHistory?.length && <li className={cx('formHint')}>{t('states.noCandidatesInStage')}</li>}
                        </ul>
                        <h3 className={cx('infoSectionTitle')}>{t('candidate.interviews')}</h3>
                        {(detail.interviews || []).length ? (
                            <ul className={cx('activityList')}>
                                {detail.interviews.map((item) => (
                                    <li className={cx('activityItem')} key={item.id}>
                                        <span className={cx('activityIcon', 'tone-primary')}><i className="fas fa-calendar-day" aria-hidden="true" /></span>
                                        <div className={cx('activityContent')}>
                                            <strong>{t('interview.datetime', { date: item.date, time: item.time })}</strong>
                                            <p>{t('interview.meta', { mode: item.mode, duration: item.duration, interviewer: item.interviewer })}</p>
                                        </div>
                                        <StatusBadge status={item.status} />
                                    </li>
                                ))}
                            </ul>
                        ) : <EmptyState title={t('states.noInterviewsYet')} description={t('states.noInterviewsYetDescription')} icon="fas fa-comments" />}
                        <h3 className={cx('infoSectionTitle')}>{t('candidate.screening')}</h3>
                        {(detail.screening?.items || []).length ? (
                            <ul className={cx('activityList')}>
                                {detail.screening.items.map((item) => {
                                    const disqualifiedId = item.disqualifiedId ?? item.id;
                                    return (
                                        <li className={cx('activityItem')} key={disqualifiedId || item.linkFile}>
                                            <span className={cx('activityIcon', 'tone-success')}><i className="fas fa-file-circle-check" aria-hidden="true" /></span>
                                            <div className={cx('activityContent')}>
                                                <strong>{t('candidate.screeningRecord', { id: disqualifiedId })}</strong>
                                                <p>{[item.positionId, item.assessmentId ? `Assessment #${item.assessmentId}` : null].filter(Boolean).join(' · ') || '—'}</p>
                                            </div>
                                            <div className={cx('tableActions')}>
                                                {item.linkFile && <a className={cx('tableAction')} href={item.linkFile} target="_blank" rel="noreferrer" aria-label={t('list.viewFile', { ns: 'cvAssessment' })} title={t('list.viewFile', { ns: 'cvAssessment' })}><i className="fas fa-file-arrow-down" aria-hidden="true" /></a>}
                                                {disqualifiedId && <Link className={cx('tableAction')} to={routes.candidateScoring.replace(':candidateId', disqualifiedId)} aria-label={t('list.score', { ns: 'cvAssessment' })} title={t('list.score', { ns: 'cvAssessment' })}><i className="fas fa-star" aria-hidden="true" /></Link>}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : <p className={cx('formHint')}>{t('candidate.noScreening')}</p>}
                    </>
                )}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirm)}
                title={t('modals.deleteCandidate.title')}
                message={t('modals.deleteCandidate.description', { name: confirm?.name || '' })}
                confirmLabel={t('actions.delete')}
                loading={submitting}
                onConfirm={runConfirm}
                onClose={() => setConfirm(null)}
            />
        </div>
    );
}
