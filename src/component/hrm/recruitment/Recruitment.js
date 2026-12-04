import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';

import routes from '../../../config/routes';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { Avatar, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, SearchField, StatusBadge } from '../common/ui';
import LibrarySelect from '../common/LibrarySelect.js';
import styles from '../hrm-pages.module.scss';
import { PositionForm, optionValue } from './RecruitmentForms';

const cx = classNames.bind(styles);

const fallbackStages = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
const stageLabel = (t, stage) => t(`stages.${String(stage || '').toLowerCase()}`, { defaultValue: stage });
const errorMessage = (error, fallback) => error?.beMessage || error?.message || fallback;

// Mirrors the backend create-position contract (POST /api/hrm/recruitment/positions):
// flat JSON body, `title` and `description` required, typed fields with defaults.
const initialPosition = {
    title: '', slug: '', department: '', location: 'Ho Chi Minh City', type: 'Full-time', status: 'Open',
    openings: 1, description: '', published: true, featured: false, deadline: '', salary: '', experience: '',
    responsibilities: [], requirements: [], benefits: [],
};

const emptyInterview = { date: '', time: '10:00', duration: 60, mode: 'Google Meet', interviewer: '' };

export default function Recruitment() {
    const { state, redirectLogin, hasPermission } = useAuth();
    const { t } = useTranslation(['recruitment', 'translation']);
    const [overview, setOverview] = useState({ candidates: [], positions: [] });
    const [options, setOptions] = useState({ departments: [], locations: [], employmentTypes: [] });
    const [stages, setStages] = useState(fallbackStages);
    const [summary, setSummary] = useState({ openPositions: 0, totalCandidates: 0, interviewing: 0, offers: 0, hired: 0, pipeline: [], interviews: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [positionForm, setPositionForm] = useState(initialPosition);
    const [positionError, setPositionError] = useState(null);
    const [candidate, setCandidate] = useState(null);
    const [candidateId, setCandidateId] = useState('');
    const [candidateLoading, setCandidateLoading] = useState(false);
    const [interviewModalOpen, setInterviewModalOpen] = useState(false);
    const [interviewForm, setInterviewForm] = useState(emptyInterview);
    const [interviewError, setInterviewError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const canAdd = hasPermission(['REC_ADD']);
    const canEdit = hasPermission(['REC_EDIT']);

    const loadOverview = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            // Pipeline aggregates and upcoming interviews come from the summary
            // endpoint; the page never derives HR metrics from raw records.
            const [data, aggregates, filterOptions] = await Promise.all([
                hrmService.getRecruitmentOverview(),
                hrmService.getRecruitmentSummary(),
                hrmService.getFilterOptions(),
            ]);
            setOverview(data);
            setSummary(aggregates);
            setOptions({
                departments: filterOptions?.departments || [],
                locations: filterOptions?.locations || [],
                employmentTypes: filterOptions?.employmentTypes || [],
            });
            const fromBe = filterOptions?.recruitmentStages || filterOptions?.stages || [];
            if (fromBe.length) setStages(fromBe.map(optionValue));
            setPositionForm((current) => ({
                ...current,
                department: current.department || optionValue(filterOptions?.departments?.[0]) || '',
                location: current.location || optionValue(filterOptions?.locations?.[0]) || '',
            }));
        } catch (loadError) {
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        loadOverview();
    }, [loadOverview, state.isAuthenticated, redirectLogin]);

    const refreshSummary = useCallback(async () => {
        try {
            setSummary(await hrmService.getRecruitmentSummary());
        } catch {
            toast.error(t('toasts.refreshFailed'));
        }
    }, [t]);

    const filteredCandidates = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return overview.candidates;
        return overview.candidates.filter((candidate) => [candidate.name, candidate.role, candidate.stage].some((value) => String(value || '').toLowerCase().includes(query)));
    }, [overview.candidates, search]);

    const moveCandidate = async (id, stage) => {
        try {
            await hrmService.updateCandidateStage(id, stage);
            setOverview((current) => ({ ...current, candidates: current.candidates.map((candidate) => candidate.id === id ? { ...candidate, stage } : candidate) }));
            refreshSummary();
            toast.success(t('toasts.stageUpdated'));
        } catch (error) {
            toast.error(errorMessage(error, t('toasts.moveFailed')));
        }
    };

    const openCandidate = async (id) => {
        setCandidateLoading(true);
        setCandidateId(id);
        try {
            setCandidate(await hrmService.getCandidateById(id));
        } catch {
            setCandidate(null);
            toast.error(t('toasts.candidateLoadFailed'));
        } finally {
            setCandidateLoading(false);
        }
    };

    const scheduleInterview = async (event) => {
        event.preventDefault();
        if (!interviewForm.date) {
            setInterviewError(t('validation.interviewDateRequired'));
            return;
        }
        setSubmitting(true);
        try {
            await hrmService.scheduleInterview({ ...interviewForm, candidateId });
            toast.success(t('toasts.interviewScheduled'));
            setInterviewModalOpen(false);
            setInterviewForm(emptyInterview);
            setInterviewError('');
            await openCandidate(candidateId);
            refreshSummary();
        } catch (error) {
            setInterviewError(errorMessage(error, t('errors.scheduleInterview')));
        } finally {
            setSubmitting(false);
        }
    };

    const createPosition = async (event) => {
        event.preventDefault();
        const title = String(positionForm.title || '').trim();
        if (!title) {
            setPositionError({ field: 'title', message: t('validation.positionTitleRequired') });
            return;
        }
        if (!String(positionForm.description || '').trim()) {
            setPositionError({ field: 'description', message: t('validation.descriptionRequired') });
            return;
        }
        setPositionError(null);
        setSubmitting(true);
        try {
            await hrmService.createPosition({ ...positionForm, title });
            setPositionForm(initialPosition);
            setModalOpen(false);
            toast.success(t('toasts.positionCreated'));
            await loadOverview();
        } catch (error) {
            // Show the BE 400/404 message when present, otherwise a local fallback.
            // BE errors are form-level because the message may name any field.
            setPositionError({ field: null, message: errorMessage(error, t('errors.createPosition')) });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                actions={canAdd ? <button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" aria-hidden="true" />{t('actions.createPosition')}</button> : null}
            />
            <div className={cx('metricGrid', 'metricGridFive')}>
                <MetricCard label={t('metrics.openPositions')} value={summary.openPositions} detail={t('metrics.openPositionsDetail')} icon="fas fa-briefcase" tone="info" />
                <MetricCard label={t('metrics.totalCandidates')} value={summary.totalCandidates} detail={t('metrics.totalCandidatesDetail')} icon="fas fa-users" />
                <MetricCard label={t('metrics.interviews')} value={summary.interviewing} detail={t('metrics.interviewsDetail')} icon="fas fa-comments" tone="warning" />
                <MetricCard label={t('metrics.offers')} value={summary.offers} detail={t('metrics.offersDetail')} icon="fas fa-envelope-open-text" tone="primary" />
                <MetricCard label={t('metrics.hired')} value={summary.hired} detail={t('metrics.hiredDetail')} icon="fas fa-user-check" tone="success" />
            </div>
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('sections.pipeline.title')}</h2><p>{t('sections.pipeline.description')}</p></div>
                    <SearchField value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} />
                </div>
                {loading ? <LoadingState rows={5} /> : error ? <ErrorState title={t('states.pipelineErrorTitle')} description={error} onRetry={loadOverview} /> : filteredCandidates.length === 0 ? (
                    <EmptyState title={t('states.noCandidates')} description={t('states.noCandidatesDescription')} icon="fas fa-user-slash" />
                ) : <Pipeline candidates={filteredCandidates} stages={stages} onMove={moveCandidate} onOpen={openCandidate} readOnly={!canEdit} />}
            </section>
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('sections.openPositions.title')}</h2><p>{t('sections.openPositions.description')}</p></div>
                    <span className={cx('statusBadge', 'status-info')}>{t('positionsCount', { count: overview.positions.length })}</span>
                </div>
                {loading ? <LoadingState rows={3} /> : <PositionTable positions={overview.positions} />}
            </section>
            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('sections.upcomingInterviews.title')}</h2><p>{t('sections.upcomingInterviews.description')}</p></div>
                    <span className={cx('statusBadge', 'status-warning')}>{t('scheduledCount', { count: summary.interviews?.length || 0 })}</span>
                </div>
                {loading ? <LoadingState rows={3} /> : <InterviewList interviews={summary.interviews} />}
            </section>

            <Modal
                open={modalOpen}
                title={t('modals.createPosition.title')}
                description={t('modals.createPosition.description')}
                onClose={() => setModalOpen(false)}
                size="lg"
                footer={<>
                    <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)} disabled={submitting}>{t('actions.cancel')}</button>
                    <button type="submit" form="position-form" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}{t('actions.createPosition')}</button>
                </>}
            >
                <form id="position-form" onSubmit={createPosition}>
                    {positionError?.field === null && <small className={cx('formError')}>{positionError.message}</small>}
                    <PositionForm
                        form={positionForm}
                        setForm={setPositionForm}
                        options={options}
                        errors={positionError?.field ? { [positionError.field]: positionError.message } : {}}
                    />
                </form>
            </Modal>

            <CandidateDetailModal
                candidate={candidate}
                loading={candidateLoading}
                onClose={() => setCandidate(null)}
                onSchedule={() => setInterviewModalOpen(true)}
                onCloseInterview={() => setInterviewModalOpen(false)}
                interviewModalOpen={interviewModalOpen}
                interviewForm={interviewForm}
                setInterviewForm={setInterviewForm}
                interviewError={interviewError}
                scheduleInterview={scheduleInterview}
                submitting={submitting}
                stages={stages}
            />
        </div>
    );
}

function CandidateDetailModal({ candidate, loading, onClose, onSchedule, onCloseInterview, interviewModalOpen, interviewForm, setInterviewForm, interviewError, scheduleInterview, submitting, stages }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    return (
        <>
            <Modal open={Boolean(candidate) || loading} size="lg" title={candidate ? candidate.name : t('modals.candidateDetails.title')} description={candidate ? t('modals.candidateDetails.description', { role: candidate.role, date: candidate.applied }) : t('modals.candidateDetails.loading')} onClose={onClose}>
                {loading || !candidate ? <LoadingState rows={5} /> : (
                    <>
                        <div className={cx('candidateHero')}>
                            <Avatar initials={candidate.initials} name={candidate.name} size="lg" tone="primary" />
                            <div className={cx('candidateHeroText')}>
                                <strong>{candidate.name}</strong>
                                <span>{candidate.role}</span>
                                <small>{t('candidate.heroMeta', { location: candidate.location, experience: candidate.experience })}</small>
                            </div>
                            <StatusBadge status={candidate.stage}>{stageLabel(t, candidate.stage)}</StatusBadge>
                        </div>
                        <div className={cx('infoGrid')}>
                            {[[t('labels.email'), candidate.email], [t('labels.phone'), candidate.phone], [t('labels.source'), candidate.source], [t('labels.rating'), `${candidate.rating}/5`]].map(([label, value]) => (
                                <div className={cx('infoItem')} key={label}><dt>{label}</dt><dd>{value}</dd></div>
                            ))}
                        </div>
                        <h3 className={cx('infoSectionTitle')}>{t('candidate.stageHistory')}</h3>
                        <ul className={cx('activityList')}>
                            {(candidate.stageHistory || []).map((step, index) => (
                                <li className={cx('activityItem')} key={`${step.stage}-${index}`}>
                                    <span className={cx('activityIcon', 'tone-info')}><i className="fas fa-circle-arrow-right" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}><strong>{stageLabel(t, step.stage)}</strong><time>{step.date}</time></div>
                                </li>
                            ))}
                        </ul>
                        <h3 className={cx('infoSectionTitle')}>{t('candidate.interviews')}</h3>
                        {(candidate.interviews || []).length ? (
                            <ul className={cx('activityList')}>
                                {candidate.interviews.map((item) => (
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
                        {(candidate.screening?.items || []).length ? (
                            <ul className={cx('activityList')}>
                                {candidate.screening.items.map((item) => {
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
                {candidate && !loading && (
                    <div className={cx('candidateFooterActions')}>
                        <button type="button" className={cx('btnPrimary')} onClick={onSchedule}><i className="fas fa-calendar-plus" aria-hidden="true" />{t('actions.scheduleInterview')}</button>
                    </div>
                )}
            </Modal>

            <Modal open={interviewModalOpen} title={t('modals.scheduleInterview.title')} description={t('modals.scheduleInterview.description')} onClose={onCloseInterview} footer={(
                <>
                    <button type="button" className={cx('btnSecondary')} onClick={onCloseInterview} disabled={submitting}>{t('actions.cancel')}</button>
                    <button type="submit" form="interview-form" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}{t('actions.schedule')}</button>
                </>
            )}>
                <form id="interview-form" className={cx('formGrid')} onSubmit={scheduleInterview} noValidate>
                    <div className={cx('formField')}><span>{t('form.date')}</span><input type="date" name="date" value={interviewForm.date} onChange={(event) => setInterviewForm((current) => ({ ...current, date: event.target.value }))} />{interviewError && <small className={cx('formError')}>{interviewError}</small>}</div>
                    <div className={cx('formField')}><span>{t('form.time')}</span><input type="time" name="time" value={interviewForm.time} onChange={(event) => setInterviewForm((current) => ({ ...current, time: event.target.value }))} /></div>
                    <div className={cx('formField')}><span>{t('form.duration')}</span><input type="number" min="15" max="480" name="duration" value={interviewForm.duration} onChange={(event) => setInterviewForm((current) => ({ ...current, duration: event.target.value }))} /></div>
                    <div className={cx('formField')}><span>{t('form.mode')}</span><LibrarySelect name="mode" value={interviewForm.mode} onChange={(event) => setInterviewForm((current) => ({ ...current, mode: event.target.value }))}><option value="Google Meet">{t('modes.googleMeet')}</option><option value="On-site">{t('modes.onSite')}</option><option value="Phone">{t('modes.phone')}</option></LibrarySelect></div>
                    <div className={cx('formField', 'formFieldFull')}><span>{t('form.interviewer')}</span><input name="interviewer" value={interviewForm.interviewer} onChange={(event) => setInterviewForm((current) => ({ ...current, interviewer: event.target.value }))} placeholder={t('form.interviewerPlaceholder')} /></div>
                </form>
            </Modal>
        </>
    );
}

function Pipeline({ candidates, stages, onMove, onOpen, readOnly }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    return (
        <div className={cx('pipeline')}>
            {stages.map((stage) => {
                const items = candidates.filter((candidate) => candidate.stage === stage);
                return (
                    <div className={cx('pipelineColumn')} key={stage}>
                        <div className={cx('pipelineColumnHeader')}><span>{stageLabel(t, stage)}</span><span className={cx('pipelineCount')}>{items.length}</span></div>
                        {items.map((candidate) => (
                            <div className={cx('candidateCard')} key={candidate.id}>
                                <div className={cx('candidateTop')}>
                                    <Avatar initials={candidate.initials} name={candidate.name} size="sm" tone="primary" />
                                    <strong>{candidate.name}</strong>
                                    <button type="button" className={cx('candidateOpen')} onClick={() => onOpen(candidate.id)} aria-label={t('aria.viewDetails', { name: candidate.name })} title={t('actions.view')}><i className="fas fa-eye" aria-hidden="true" /></button>
                                </div>
                                <p>{candidate.role}</p>
                                <div className={cx('candidateMeta')}><span>{candidate.location}</span><span>{candidate.rating}/5</span></div>
                                {readOnly ? <StatusBadge status={candidate.stage}>{stageLabel(t, candidate.stage)}</StatusBadge> : (
                                    <LibrarySelect className={cx('stageSelect')} value={candidate.stage} onChange={(event) => onMove(candidate.id, event.target.value)} aria-label={t('aria.move', { name: candidate.name })}>
                                        {stages.map((option) => <option key={option} value={option}>{stageLabel(t, option)}</option>)}
                                    </LibrarySelect>
                                )}
                            </div>
                        ))}
                        {items.length === 0 && <p className={cx('formHint')}>{t('states.noCandidatesInStage')}</p>}
                    </div>
                );
            })}
        </div>
    );
}

function PositionTable({ positions }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    return positions.length ? (
        <div className={cx('dataTableWrap')}>
            <table className={cx('dataTable')}>
                <thead><tr>
                    <th>{t('columns.position')}</th><th>{t('columns.department')}</th><th>{t('columns.location')}</th>
                    <th>{t('columns.type')}</th><th>{t('columns.openings')}</th><th>{t('columns.deadline')}</th>
                    <th>{t('columns.status')}</th>
                </tr></thead>
                <tbody>
                    {positions.map((position) => (
                        <tr key={position.id}>
                            <td><strong>{position.title}</strong><div className={cx('formHint')}>{position.id}</div></td>
                            <td>{position.department}</td><td>{position.location}</td><td>{position.type}</td>
                            <td>{position.openings ?? 1}</td><td>{position.deadline || '—'}</td>
                            <td><StatusBadge status={position.status} /></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    ) : <EmptyState title={t('states.noOpenPositions')} description={t('states.noOpenPositionsDescription')} />;
}

/** Upcoming interview schedule derived from the recruitment summary. */
function InterviewList({ interviews }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    if (!interviews?.length) {
        return <EmptyState title={t('states.noInterviewsScheduled')} description={t('states.noInterviewsScheduledDescription')} icon="fas fa-calendar-day" />;
    }
    return (
        <ul className={cx('interviewList')}>
            {interviews.map((interview) => (
                <li className={cx('interviewRow')} key={interview.id}>
                    <span className={cx('interviewDate')}><strong>{interview.date}</strong><span>{interview.time}</span></span>
                    <div className={cx('interviewText')}>
                        <strong>{interview.candidateName}</strong>
                        <span>{interview.role}</span>
                        <small><i className="fas fa-video" aria-hidden="true" /> {t('interview.meta', { mode: interview.mode, duration: interview.duration, interviewer: interview.interviewer })}</small>
                    </div>
                    <StatusBadge status={interview.status} />
                </li>
            ))}
        </ul>
    );
}
