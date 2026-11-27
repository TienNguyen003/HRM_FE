import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { Avatar, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, SearchField, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

// Filter options may be plain strings or `{ name/id }` objects depending on the endpoint.
const optionValue = (item) => (typeof item === 'string' ? item : item?.name || item?.id || '');
const optionLabel = (item) => (typeof item === 'string' ? item : item?.name || item?.label || optionValue(item));

const stages = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
const initialPosition = { title: '', department: '', location: '', type: 'Full-time', openings: 1, description: '' };
const emptyInterview = { date: '', time: '10:00', duration: 60, mode: 'Google Meet', interviewer: '' };

export default function Recruitment() {
    const { state, redirectLogin } = useAuth();
    const { t } = useTranslation(['recruitment', 'translation']);
    const [overview, setOverview] = useState({ candidates: [], positions: [] });
    const [options, setOptions] = useState({ departments: [], locations: [] });
    const [summary, setSummary] = useState({ openPositions: 0, totalCandidates: 0, interviewing: 0, offers: 0, hired: 0, interviews: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [positionForm, setPositionForm] = useState(initialPosition);
    const [candidate, setCandidate] = useState(null);
    const [candidateId, setCandidateId] = useState('');
    const [candidateLoading, setCandidateLoading] = useState(false);
    const [interviewModalOpen, setInterviewModalOpen] = useState(false);
    const [interviewForm, setInterviewForm] = useState(emptyInterview);
    const [interviewError, setInterviewError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const loadOverview = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            // Pipeline aggregates and upcoming interviews come from the service so
            // the page never derives HR metrics from raw records itself.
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
            });
            setPositionForm((current) => ({
                ...current,
                department: current.department || filterOptions?.departments?.[0] || '',
                location: current.location || filterOptions?.locations?.[0] || '',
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
        } catch (summaryError) {
            toast.error(t('toasts.refreshFailed'));
        }
    }, [t]);

    const filteredCandidates = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return overview.candidates;
        return overview.candidates.filter((candidate) => [candidate.name, candidate.role, candidate.stage].some((value) => value.toLowerCase().includes(query)));
    }, [overview.candidates, search]);

    const moveCandidate = async (id, stage) => {
        try {
            await hrmService.updateCandidateStage(id, stage);
            setOverview((current) => ({ ...current, candidates: current.candidates.map((candidate) => candidate.id === id ? { ...candidate, stage } : candidate) }));
            refreshSummary();
            toast.success(t('toasts.stageUpdated'));
        } catch (moveError) {
            toast.error(t('toasts.moveFailed'));
        }
    };

    const openCandidate = async (id) => {
        setCandidateLoading(true);
        setCandidateId(id);
        try {
            setCandidate(await hrmService.getCandidateById(id));
        } catch (candidateError) {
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
            await hrmService.scheduleInterview({ ...interviewForm, candidateId: candidateId });
            toast.success(t('toasts.interviewScheduled'));
            setInterviewModalOpen(false);
            setInterviewForm(emptyInterview);
            setInterviewError('');
            await openCandidate(candidateId);
            refreshSummary();
        } catch (scheduleError) {
            setInterviewError(t('errors.scheduleInterview'));
        } finally {
            setSubmitting(false);
        }
    };

    const createPosition = async (event) => {
        event.preventDefault();
        if (!positionForm.title.trim()) return;
        await hrmService.createPosition(positionForm);
        setPositionForm(initialPosition);
        setModalOpen(false);
        toast.success(t('toasts.positionCreated'));
        await loadOverview();
    };

    return <RecruitmentView {...{ t, overview, summary, options, loading, error, search, setSearch, loadOverview, filteredCandidates, moveCandidate, modalOpen, setModalOpen, positionForm, setPositionForm, createPosition, candidate, candidateLoading, openCandidate, setCandidate, interviewModalOpen, setInterviewModalOpen, interviewForm, setInterviewForm, interviewError, scheduleInterview, submitting }} />;
}


function RecruitmentView({ t, overview, summary, options, loading, error, search, setSearch, loadOverview, filteredCandidates, moveCandidate, modalOpen, setModalOpen, positionForm, setPositionForm, createPosition, candidate, candidateLoading, openCandidate, setCandidate, interviewModalOpen, setInterviewModalOpen, interviewForm, setInterviewForm, interviewError, scheduleInterview, submitting }) {
    const departments = options.departments?.length ? options.departments : ['Engineering', 'Product & Design', 'People & Culture', 'Finance'];
    const locations = options.locations || [];
    return <div className={cx('hrmPage')}>
        <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" aria-hidden="true" />{t('actions.createPosition')}</button>} />
        <div className={cx('metricGrid', 'metricGridFive')}>
            <MetricCard label={t('metrics.openPositions')} value={summary.openPositions} detail={t('metrics.openPositionsDetail')} icon="fas fa-briefcase" tone="info" />
            <MetricCard label={t('metrics.totalCandidates')} value={summary.totalCandidates} detail={t('metrics.totalCandidatesDetail')} icon="fas fa-users" />
            <MetricCard label={t('metrics.interviews')} value={summary.interviewing} detail={t('metrics.interviewsDetail')} icon="fas fa-comments" tone="warning" />
            <MetricCard label={t('metrics.offers')} value={summary.offers} detail={t('metrics.offersDetail')} icon="fas fa-envelope-open-text" tone="primary" />
            <MetricCard label={t('metrics.hired')} value={summary.hired} detail={t('metrics.hiredDetail')} icon="fas fa-user-check" tone="success" />
        </div>
        <section className={cx('section')}><div className={cx('sectionHeader')}><div><h2>{t('sections.pipeline.title')}</h2><p>{t('sections.pipeline.description')}</p></div><SearchField value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} /></div>{loading ? <LoadingState rows={5} /> : error ? <ErrorState title={t('states.pipelineErrorTitle')} description={error} onRetry={loadOverview} /> : filteredCandidates.length === 0 ? <EmptyState title={t('states.noCandidates')} description={t('states.noCandidatesDescription')} icon="fas fa-user-slash" /> : <Pipeline candidates={filteredCandidates} onMove={moveCandidate} onOpen={openCandidate} />}</section>
        <section className={cx('section')}><div className={cx('sectionHeader')}><div><h2>{t('sections.openPositions.title')}</h2><p>{t('sections.openPositions.description')}</p></div><span className={cx('statusBadge', 'status-info')}>{t('positionsCount', { count: overview.positions.length })}</span></div>{loading ? <LoadingState rows={3} /> : <PositionTable positions={overview.positions} />}</section>
        <section className={cx('section')}><div className={cx('sectionHeader')}><div><h2>{t('sections.upcomingInterviews.title')}</h2><p>{t('sections.upcomingInterviews.description')}</p></div><span className={cx('statusBadge', 'status-warning')}>{t('scheduledCount', { count: summary.interviews.length })}</span></div>{loading ? <LoadingState rows={3} /> : <InterviewList interviews={summary.interviews} />}</section>
        <Modal open={modalOpen} title={t('modals.createPosition.title')} description={t('modals.createPosition.description')} onClose={() => setModalOpen(false)} footer={<><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" form="position-form" className={cx('btnPrimary')}>{t('actions.createPosition')}</button></>}><form id="position-form" className={cx('formGrid')} onSubmit={createPosition}><Field label={t('form.positionTitle')} name="title" value={positionForm.title} onChange={(event) => setPositionForm((current) => ({ ...current, title: event.target.value }))} placeholder={t('form.positionTitlePlaceholder')} /><label className={cx('formField')}><span>{t('form.department')}</span><LibrarySelect value={positionForm.department} onChange={(event) => setPositionForm((current) => ({ ...current, department: event.target.value }))}>{departments.map((item) => { const value = optionValue(item); return <option key={value} value={value}>{optionLabel(item)}</option>; })}</LibrarySelect></label>{locations.length ? (
    <label className={cx('formField')}><span>{t('form.location')}</span><LibrarySelect name="location" value={positionForm.location} onChange={(event) => setPositionForm((current) => ({ ...current, location: event.target.value }))}>{locations.map((item) => { const value = optionValue(item); return <option key={value} value={value}>{optionLabel(item)}</option>; })}</LibrarySelect></label>
) : (
    <Field label={t('form.location')} name="location" value={positionForm.location} onChange={(event) => setPositionForm((current) => ({ ...current, location: event.target.value }))} />
)}<label className={cx('formField')}><span>{t('form.employmentType')}</span><LibrarySelect value={positionForm.type} onChange={(event) => setPositionForm((current) => ({ ...current, type: event.target.value }))}><option value="Full-time">{t('employmentTypes.fullTime')}</option><option value="Part-time">{t('employmentTypes.partTime')}</option><option value="Contract">{t('employmentTypes.contract')}</option></LibrarySelect></label></form></Modal>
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
        />
    </div>;
}

function CandidateDetailModal({ candidate, loading, onClose, onSchedule, onCloseInterview, interviewModalOpen, interviewForm, setInterviewForm, interviewError, scheduleInterview, submitting }) {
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
                            <StatusBadge status={candidate.stage}>{t(`stages.${candidate.stage.toLowerCase()}`)}</StatusBadge>
                        </div>
                        <div className={cx('infoGrid')}>
                            {[[t('labels.email'), candidate.email], [t('labels.phone'), candidate.phone], [t('labels.source'), candidate.source], [t('labels.rating'), `${candidate.rating}/5`]].map(([label, value]) => (
                                <div className={cx('infoItem')} key={label}><dt>{label}</dt><dd>{value}</dd></div>
                            ))}
                        </div>
                        <h3 className={cx('infoSectionTitle')}>{t('candidate.stageHistory')}</h3>
                        <ul className={cx('activityList')}>
                            {candidate.stageHistory.map((step, index) => (
                                <li className={cx('activityItem')} key={`${step.stage}-${index}`}>
                                    <span className={cx('activityIcon', 'tone-info')}><i className="fas fa-circle-arrow-right" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}><strong>{t(`stages.${step.stage.toLowerCase()}`)}</strong><time>{step.date}</time></div>
                                </li>
                            ))}
                        </ul>
                        <h3 className={cx('infoSectionTitle')}>{t('candidate.interviews')}</h3>
                        {candidate.interviews.length ? (
                            <ul className={cx('activityList')}>
                                {candidate.interviews.map((item) => (
                                    <li className={cx('activityItem')} key={item.id}>
                                        <span className={cx('activityIcon', 'tone-primary')}><i className="fas fa-calendar-day" aria-hidden="true" /></span>
                                        <div className={cx('activityContent')}><strong>{t('interview.datetime', { date: item.date, time: item.time })}</strong><p>{t('interview.meta', { mode: item.mode, duration: item.duration, interviewer: item.interviewer })}</p></div>
                                        <StatusBadge status={item.status} />
                                    </li>
                                ))}
                            </ul>
                        ) : <EmptyState title={t('states.noInterviewsYet')} description={t('states.noInterviewsYetDescription')} icon="fas fa-comments" />}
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
                    <div className={cx('formField')}><span>{t('form.duration')}</span><input type="number" min="15" max="240" name="duration" value={interviewForm.duration} onChange={(event) => setInterviewForm((current) => ({ ...current, duration: event.target.value }))} /></div>
                    <div className={cx('formField')}><span>{t('form.mode')}</span><LibrarySelect name="mode" value={interviewForm.mode} onChange={(event) => setInterviewForm((current) => ({ ...current, mode: event.target.value }))}><option value="Google Meet">{t('modes.googleMeet')}</option><option value="On-site">{t('modes.onSite')}</option><option value="Phone">{t('modes.phone')}</option></LibrarySelect></div>
                    <div className={cx('formField', 'formFieldFull')}><span>{t('form.interviewer')}</span><input name="interviewer" value={interviewForm.interviewer} onChange={(event) => setInterviewForm((current) => ({ ...current, interviewer: event.target.value }))} placeholder={t('form.interviewerPlaceholder')} /></div>
                </form>
            </Modal>
        </>
    );
}


function Pipeline({ candidates, onMove, onOpen }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    return <div className={cx('pipeline')}>{stages.map((stage) => { const items = candidates.filter((candidate) => candidate.stage === stage); return <div className={cx('pipelineColumn')} key={stage}><div className={cx('pipelineColumnHeader')}><span>{t(`stages.${stage.toLowerCase()}`)}</span><span className={cx('pipelineCount')}>{items.length}</span></div>{items.map((candidate) => <div className={cx('candidateCard')} key={candidate.id}><div className={cx('candidateTop')}><Avatar initials={candidate.initials} name={candidate.name} size="sm" tone="primary" /><strong>{candidate.name}</strong><button type="button" className={cx('candidateOpen')} onClick={() => onOpen(candidate.id)} aria-label={t('aria.viewDetails', { name: candidate.name })}><i className="fas fa-circle-info" aria-hidden="true" /></button></div><p>{candidate.role}</p><div className={cx('candidateMeta')}><span>{candidate.location}</span><span>{candidate.rating}/5</span></div><LibrarySelect className={cx('stageSelect')} value={candidate.stage} onChange={(event) => onMove(candidate.id, event.target.value)} aria-label={t('aria.move', { name: candidate.name })}>{stages.map((option) => <option key={option} value={option}>{t(`stages.${option.toLowerCase()}`)}</option>)}</LibrarySelect></div>)}{items.length === 0 && <p className={cx('formHint')}>{t('states.noCandidatesInStage')}</p>}</div>; })}</div>;
}

function PositionTable({ positions }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    return positions.length ? <div className={cx('dataTableWrap')}><table className={cx('dataTable')}><thead><tr><th>{t('columns.position')}</th><th>{t('columns.department')}</th><th>{t('columns.location')}</th><th>{t('columns.type')}</th><th>{t('columns.candidates')}</th><th>{t('columns.status')}</th><th>{t('columns.created')}</th></tr></thead><tbody>{positions.map((position) => <tr key={position.id}><td><strong>{position.title}</strong><div className={cx('formHint')}>{position.id}</div></td><td>{position.department}</td><td>{position.location}</td><td>{position.type}</td><td>{position.candidates}</td><td><StatusBadge status={position.status} /></td><td>{position.created}</td></tr>)}</tbody></table></div> : <EmptyState title={t('states.noOpenPositions')} description={t('states.noOpenPositionsDescription')} />;
}

function Field({ label, name, value, placeholder, onChange }) {
    return <label className={cx('formField')}><span>{label}</span><input name={name} value={value} placeholder={placeholder} onChange={onChange} /></label>;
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

