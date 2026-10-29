import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { Avatar, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, SearchField, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);
const stages = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
const initialPosition = { title: '', department: 'Engineering', location: 'Ho Chi Minh City', type: 'Full-time', openings: 1, description: '' };
const emptyInterview = { date: '', time: '10:00', duration: 60, mode: 'Google Meet', interviewer: '' };

export default function Recruitment() {
    const { state, redirectLogin } = useAuth();
    const { t } = useTranslation();
    const [overview, setOverview] = useState({ candidates: [], positions: [] });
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
            const [data, aggregates] = await Promise.all([
                hrmService.getRecruitmentOverview(),
                hrmService.getRecruitmentSummary(),
            ]);
            setOverview(data);
            setSummary(aggregates);
        } catch (loadError) {
            setError('Unable to load recruitment workspace. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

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
            toast.error('Unable to refresh pipeline metrics.');
        }
    }, []);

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
            toast.success('Candidate stage updated.');
        } catch (moveError) {
            toast.error('Unable to move the candidate.');
        }
    };

    const openCandidate = async (id) => {
        setCandidateLoading(true);
        setCandidateId(id);
        try {
            setCandidate(await hrmService.getCandidateById(id));
        } catch (candidateError) {
            setCandidate(null);
            toast.error('Unable to load candidate details.');
        } finally {
            setCandidateLoading(false);
        }
    };

    const scheduleInterview = async (event) => {
        event.preventDefault();
        if (!interviewForm.date) {
            setInterviewError('Interview date is required.');
            return;
        }
        setSubmitting(true);
        try {
            await hrmService.scheduleInterview({ ...interviewForm, candidateId: candidateId });
            toast.success('Interview scheduled.');
            setInterviewModalOpen(false);
            setInterviewForm(emptyInterview);
            setInterviewError('');
            await openCandidate(candidateId);
            refreshSummary();
        } catch (scheduleError) {
            setInterviewError('Unable to schedule this interview.');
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
        toast.success('Job position created.');
        await loadOverview();
    };

    return <RecruitmentView {...{ t, overview, summary, loading, error, search, setSearch, loadOverview, filteredCandidates, moveCandidate, modalOpen, setModalOpen, positionForm, setPositionForm, createPosition, candidate, candidateLoading, openCandidate, setCandidate, interviewModalOpen, setInterviewModalOpen, interviewForm, setInterviewForm, interviewError, scheduleInterview, submitting }} />;
}


function RecruitmentView({ t, overview, summary, loading, error, search, setSearch, loadOverview, filteredCandidates, moveCandidate, modalOpen, setModalOpen, positionForm, setPositionForm, createPosition, candidate, candidateLoading, openCandidate, setCandidate, interviewModalOpen, setInterviewModalOpen, interviewForm, setInterviewForm, interviewError, scheduleInterview, submitting }) {
    return <div className={cx('hrmPage')}>
        <PageHeader eyebrow="Talent acquisition" title={t('common.Recruitment', 'Recruitment')} description="Manage open positions and move candidates through a transparent hiring pipeline." actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" aria-hidden="true" />Create position</button>} />
        <div className={cx('metricGrid', 'metricGridFive')}>
            <MetricCard label="Open positions" value={summary.openPositions} detail="Actively hiring" icon="fas fa-briefcase" tone="info" />
            <MetricCard label="Total candidates" value={summary.totalCandidates} detail="In the pipeline" icon="fas fa-users" />
            <MetricCard label="Interviews" value={summary.interviewing} detail="Scheduled or in progress" icon="fas fa-comments" tone="warning" />
            <MetricCard label="Offers out" value={summary.offers} detail="Awaiting a decision" icon="fas fa-envelope-open-text" tone="primary" />
            <MetricCard label="Hired this cycle" value={summary.hired} detail="Great progress" icon="fas fa-user-check" tone="success" />
        </div>
        <section className={cx('section')}><div className={cx('sectionHeader')}><div><h2>Hiring pipeline</h2><p>Keep every candidate moving with a clear next step.</p></div><SearchField value={search} onChange={setSearch} placeholder="Search candidates..." /></div>{loading ? <LoadingState rows={5} /> : error ? <ErrorState title="Unable to load pipeline" description={error} onRetry={loadOverview} /> : filteredCandidates.length === 0 ? <EmptyState title="No candidates found" description="Try a different search term." icon="fas fa-user-slash" /> : <Pipeline candidates={filteredCandidates} onMove={moveCandidate} onOpen={openCandidate} />}</section>
        <section className={cx('section')}><div className={cx('sectionHeader')}><div><h2>Open positions</h2><p>Current hiring demand across the organization.</p></div><span className={cx('statusBadge', 'status-info')}>{overview.positions.length} positions</span></div>{loading ? <LoadingState rows={3} /> : <PositionTable positions={overview.positions} />}</section>
        <section className={cx('section')}><div className={cx('sectionHeader')}><div><h2>Upcoming interviews</h2><p>The next conversations on your interview calendar.</p></div><span className={cx('statusBadge', 'status-warning')}>{summary.interviews.length} scheduled</span></div>{loading ? <LoadingState rows={3} /> : <InterviewList interviews={summary.interviews} />}</section>
        <Modal open={modalOpen} title="Create job position" description="Add a new position to the recruitment workspace." onClose={() => setModalOpen(false)} footer={<><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" form="position-form" className={cx('btnPrimary')}>Create position</button></>}><form id="position-form" className={cx('formGrid')} onSubmit={createPosition}><Field label="Position title *" name="title" value={positionForm.title} onChange={(event) => setPositionForm((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Product Manager" /><label className={cx('formField')}><span>Department</span><select value={positionForm.department} onChange={(event) => setPositionForm((current) => ({ ...current, department: event.target.value }))}><option>Engineering</option><option>Product & Design</option><option>People & Culture</option><option>Finance</option></select></label><Field label="Location" name="location" value={positionForm.location} onChange={(event) => setPositionForm((current) => ({ ...current, location: event.target.value }))} /><label className={cx('formField')}><span>Employment type</span><select value={positionForm.type} onChange={(event) => setPositionForm((current) => ({ ...current, type: event.target.value }))}><option>Full-time</option><option>Part-time</option><option>Contract</option></select></label></form></Modal>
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
    return (
        <>
            <Modal open={Boolean(candidate) || loading} size="lg" title={candidate ? candidate.name : 'Candidate details'} description={candidate ? `${candidate.role} · applied ${candidate.applied}` : 'Loading candidate details'} onClose={onClose}>
                {loading || !candidate ? <LoadingState rows={5} /> : (
                    <>
                        <div className={cx('candidateHero')}>
                            <Avatar initials={candidate.initials} name={candidate.name} size="lg" tone="primary" />
                            <div className={cx('candidateHeroText')}>
                                <strong>{candidate.name}</strong>
                                <span>{candidate.role}</span>
                                <small>{candidate.location} · {candidate.experience} experience</small>
                            </div>
                            <StatusBadge status={candidate.stage} />
                        </div>
                        <div className={cx('infoGrid')}>
                            {[['Email', candidate.email], ['Phone', candidate.phone], ['Source', candidate.source], ['Rating', `${candidate.rating}/5`]].map(([label, value]) => (
                                <div className={cx('infoItem')} key={label}><dt>{label}</dt><dd>{value}</dd></div>
                            ))}
                        </div>
                        <h3 className={cx('infoSectionTitle')}>Stage history</h3>
                        <ul className={cx('activityList')}>
                            {candidate.stageHistory.map((step, index) => (
                                <li className={cx('activityItem')} key={`${step.stage}-${index}`}>
                                    <span className={cx('activityIcon', 'tone-info')}><i className="fas fa-circle-step-forward" aria-hidden="true" /></span>
                                    <div className={cx('activityContent')}><strong>{step.stage}</strong><time>{step.date}</time></div>
                                </li>
                            ))}
                        </ul>
                        <h3 className={cx('infoSectionTitle')}>Interviews</h3>
                        {candidate.interviews.length ? (
                            <ul className={cx('activityList')}>
                                {candidate.interviews.map((item) => (
                                    <li className={cx('activityItem')} key={item.id}>
                                        <span className={cx('activityIcon', 'tone-primary')}><i className="fas fa-calendar-day" aria-hidden="true" /></span>
                                        <div className={cx('activityContent')}><strong>{item.date} at {item.time}</strong><p>{item.mode} · {item.duration} min · {item.interviewer}</p></div>
                                        <StatusBadge status={item.status} />
                                    </li>
                                ))}
                            </ul>
                        ) : <EmptyState title="No interviews yet" description="Schedule an interview to keep the process moving." icon="fas fa-comments" />}
                    </>
                )}
                {candidate && !loading && (
                    <div className={cx('candidateFooterActions')}>
                        <button type="button" className={cx('btnPrimary')} onClick={onSchedule}><i className="fas fa-calendar-plus" aria-hidden="true" />Schedule interview</button>
                    </div>
                )}
            </Modal>

            <Modal open={interviewModalOpen} title="Schedule interview" description="Pick a time and interviewer for the candidate." onClose={onCloseInterview} footer={(
                <>
                    <button type="button" className={cx('btnSecondary')} onClick={onCloseInterview} disabled={submitting}>Cancel</button>
                    <button type="submit" form="interview-form" className={cx('btnPrimary')} disabled={submitting}>{submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}Schedule</button>
                </>
            )}>
                <form id="interview-form" className={cx('formGrid')} onSubmit={scheduleInterview} noValidate>
                    <div className={cx('formField')}><span>Date *</span><input type="date" name="date" value={interviewForm.date} onChange={(event) => setInterviewForm((current) => ({ ...current, date: event.target.value }))} />{interviewError && <small className={cx('formError')}>{interviewError}</small>}</div>
                    <div className={cx('formField')}><span>Time</span><input type="time" name="time" value={interviewForm.time} onChange={(event) => setInterviewForm((current) => ({ ...current, time: event.target.value }))} /></div>
                    <div className={cx('formField')}><span>Duration (min)</span><input type="number" min="15" max="240" name="duration" value={interviewForm.duration} onChange={(event) => setInterviewForm((current) => ({ ...current, duration: event.target.value }))} /></div>
                    <div className={cx('formField')}><span>Mode</span><select name="mode" value={interviewForm.mode} onChange={(event) => setInterviewForm((current) => ({ ...current, mode: event.target.value }))}><option>Google Meet</option><option>On-site</option><option>Phone</option></select></div>
                    <div className={cx('formField', 'formFieldFull')}><span>Interviewer</span><input name="interviewer" value={interviewForm.interviewer} onChange={(event) => setInterviewForm((current) => ({ ...current, interviewer: event.target.value }))} placeholder="e.g. Tran Thi Mai" /></div>
                </form>
            </Modal>
        </>
    );
}


function Pipeline({ candidates, onMove, onOpen }) {
    return <div className={cx('pipeline')}>{stages.map((stage) => { const items = candidates.filter((candidate) => candidate.stage === stage); return <div className={cx('pipelineColumn')} key={stage}><div className={cx('pipelineColumnHeader')}><span>{stage}</span><span className={cx('pipelineCount')}>{items.length}</span></div>{items.map((candidate) => <div className={cx('candidateCard')} key={candidate.id}><div className={cx('candidateTop')}><Avatar initials={candidate.initials} name={candidate.name} size="sm" tone="primary" /><strong>{candidate.name}</strong><button type="button" className={cx('candidateOpen')} onClick={() => onOpen(candidate.id)} aria-label={`View ${candidate.name} details`}><i className="fas fa-circle-info" aria-hidden="true" /></button></div><p>{candidate.role}</p><div className={cx('candidateMeta')}><span>{candidate.location}</span><span>{candidate.rating}/5</span></div><select className={cx('stageSelect')} value={candidate.stage} onChange={(event) => onMove(candidate.id, event.target.value)} aria-label={`Move ${candidate.name}`}>{stages.map((option) => <option key={option} value={option}>{option}</option>)}</select></div>)}{items.length === 0 && <p className={cx('formHint')}>No candidates</p>}</div>; })}</div>;
}

function PositionTable({ positions }) {
    return positions.length ? <div className={cx('dataTableWrap')}><table className={cx('dataTable')}><thead><tr><th>Position</th><th>Department</th><th>Location</th><th>Type</th><th>Candidates</th><th>Status</th><th>Created</th></tr></thead><tbody>{positions.map((position) => <tr key={position.id}><td><strong>{position.title}</strong><div className={cx('formHint')}>{position.id}</div></td><td>{position.department}</td><td>{position.location}</td><td>{position.type}</td><td>{position.candidates}</td><td><StatusBadge status={position.status} /></td><td>{position.created}</td></tr>)}</tbody></table></div> : <EmptyState title="No open positions" description="Create a position to start building your hiring plan." />;
}

function Field({ label, name, value, placeholder, onChange }) {
    return <label className={cx('formField')}><span>{label}</span><input name={name} value={value} placeholder={placeholder} onChange={onChange} /></label>;
}

/** Upcoming interview schedule derived from the recruitment summary. */
function InterviewList({ interviews }) {
    if (!interviews?.length) {
        return <EmptyState title="No interviews scheduled" description="Schedule an interview from a candidate card to see it here." icon="fas fa-calendar-day" />;
    }
    return (
        <ul className={cx('interviewList')}>
            {interviews.map((interview) => (
                <li className={cx('interviewRow')} key={interview.id}>
                    <span className={cx('interviewDate')}><strong>{interview.date}</strong><span>{interview.time}</span></span>
                    <div className={cx('interviewText')}>
                        <strong>{interview.candidateName}</strong>
                        <span>{interview.role}</span>
                        <small><i className="fas fa-video" aria-hidden="true" /> {interview.mode} &middot; {interview.duration} min &middot; {interview.interviewer}</small>
                    </div>
                    <StatusBadge status={interview.status} />
                </li>
            ))}
        </ul>
    );
}
