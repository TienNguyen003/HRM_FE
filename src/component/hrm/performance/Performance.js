import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, ProgressBar, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);
const tabs = [
    { id: 'goals', label: 'Goals', icon: 'fas fa-bullseye' },
    { id: 'kpis', label: 'KPIs', icon: 'fas fa-gauge-high' },
    { id: 'reviews', label: 'Reviews', icon: 'fas fa-star' },
    { id: 'feedback', label: 'Feedback', icon: 'fas fa-comment-dots' },
];
const initialGoal = { title: '', owner: '', department: 'Engineering', due: '', priority: 'Medium', metric: '', target: '' };

export default function Performance() {
    const { state, redirectLogin } = useAuth();
    const [data, setData] = useState({ goals: [], kpis: [], reviews: [], feedback: [], employees: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [tab, setTab] = useState('goals');
    const [modalOpen, setModalOpen] = useState(false);
    const [goal, setGoal] = useState(initialGoal);
    const [goalError, setGoalError] = useState('');
    const [review, setReview] = useState(null);
    const [reviewLoading, setReviewLoading] = useState(false);
    const [options, setOptions] = useState({ departments: [], priorities: [] });

    const loadPerformance = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [overview, filterOptions] = await Promise.all([
                hrmService.getPerformanceOverview(),
                hrmService.getFilterOptions(),
            ]);
            setData(overview);
            setOptions({ departments: filterOptions.departments, priorities: filterOptions.goalPriorities });
        } catch (loadError) {
            setError('Unable to load performance workspace. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        loadPerformance();
    }, [loadPerformance, state.isAuthenticated, redirectLogin]);

    const createGoal = async (event) => {
        event.preventDefault();
        if (!goal.title.trim() || !goal.owner.trim()) {
            setGoalError('Goal title and owner are required.');
            return;
        }
        try {
            await hrmService.createGoal(goal);
            setGoal(initialGoal);
            setModalOpen(false);
            setGoalError('');
            toast.success('Goal created successfully.');
            await loadPerformance();
        } catch (createError) {
            toast.error('Unable to create goal. Please try again.');
        }
    };

    const openReview = async (id) => {
        setReviewLoading(true);
        try {
            setReview(await hrmService.getReviewById(id));
        } catch (reviewError) {
            toast.error('Unable to load the review.');
        } finally {
            setReviewLoading(false);
        }
    };

    const updateGoalProgress = async (id, progress) => {
        try {
            const updated = await hrmService.updateGoalProgress(id, progress);
            setData((current) => ({ ...current, goals: current.goals.map((goal) => (goal.id === id ? updated : goal)) }));
            toast.success('Goal progress updated.');
        } catch (progressError) {
            toast.error('Unable to update goal progress.');
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow="Talent development" title="Performance" description="Align goals, review progress and support meaningful performance conversations." actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" aria-hidden="true" />Create goal</button>} />
            <div className={cx('metricGrid')}>
                <MetricCard label="Active goals" value={data.goals.length} detail="Across the organization" icon="fas fa-bullseye" tone="info" />
                <MetricCard label="On track" value={data.goals.filter((item) => item.status === 'On Track').length} detail="Healthy progress" icon="fas fa-arrow-trend-up" tone="success" />
                <MetricCard label="At risk" value={data.goals.filter((item) => item.status === 'At Risk').length} detail="Needs attention" icon="fas fa-triangle-exclamation" tone="warning" />
                <MetricCard label="Pending reviews" value={data.reviews.filter((item) => item.status === 'Pending').length} detail="Manager action needed" icon="fas fa-star" tone="danger" />
            </div>
            <section className={cx('section')}>
                <Tabs items={tabs} activeTab={tab} onChange={setTab} label="Performance sections" />
                <div className={cx('profileTabContent')}>
                    {loading ? <LoadingState rows={5} /> : error ? <ErrorState title="Unable to load performance" description={error} onRetry={loadPerformance} /> : tab === 'goals' ? <Goals goals={data.goals} onUpdateProgress={updateGoalProgress} /> : tab === 'kpis' ? <KpiList kpis={data.kpis} /> : tab === 'reviews' ? <Reviews reviews={data.reviews} onOpen={openReview} /> : <Feedback items={data.feedback} />}
                </div>
            </section>
            <Modal open={modalOpen} title="Create goal" description="Define a measurable outcome for an employee or team." onClose={() => setModalOpen(false)} footer={<><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" form="goal-form" className={cx('btnPrimary')}>Create goal</button></>}>
                <form id="goal-form" className={cx('formGrid')} onSubmit={createGoal}>
                    <label className={cx('formField', 'formFieldFull')}><span>Goal title *</span><input value={goal.title} onChange={(event) => setGoal((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Improve onboarding completion" />{goalError && <small className={cx('formError')}>{goalError}</small>}</label>
                    <label className={cx('formField')}><span>Owner *</span><input value={goal.owner} onChange={(event) => setGoal((current) => ({ ...current, owner: event.target.value }))} placeholder="Employee name" /></label>
                    <label className={cx('formField')}><span>Department</span><select value={goal.department} onChange={(event) => setGoal((current) => ({ ...current, department: event.target.value }))}>{(options.departments.length ? options.departments : ['Engineering', 'Product & Design', 'People & Culture', 'Finance', 'Executive']).map((item) => <option key={item}>{item}</option>)}</select></label>
                    <label className={cx('formField')}><span>Due date</span><input type="date" value={goal.due} onChange={(event) => setGoal((current) => ({ ...current, due: event.target.value }))} /></label>
                    <label className={cx('formField')}><span>Priority</span><select value={goal.priority} onChange={(event) => setGoal((current) => ({ ...current, priority: event.target.value }))}>{(options.priorities.length ? options.priorities : ['High', 'Medium', 'Low']).map((item) => <option key={item}>{item}</option>)}</select></label>
                </form>
            </Modal>
            <ReviewDetailModal review={review} loading={reviewLoading} onClose={() => setReview(null)} />
        </div>
    );
}


function Goals({ goals, onUpdateProgress }) {
    return goals.length ? <div className={cx('goalList')}>{goals.map((item) => <GoalCard key={item.id} goal={item} onUpdateProgress={onUpdateProgress} />)}</div> : <EmptyState title="No goals yet" description="Create a goal to start tracking performance outcomes." icon="fas fa-bullseye" />;
}

function GoalCard({ goal, onUpdateProgress }) {
    const [value, setValue] = useState(goal.progress);
    const [editing, setEditing] = useState(false);

    const save = () => {
        setEditing(false);
        if (value === goal.progress) return;
        onUpdateProgress?.(goal.id, value);
    };

    return (
        <article className={cx('goalCard')}>
            <div className={cx('goalHeader')}>
                <div><span className={cx('formHint')}>{goal.id} · {goal.department}</span><h3>{goal.title}</h3></div>
                <StatusBadge status={goal.status} />
            </div>
            <div className={cx('goalMeta')}>
                <span>Owner: <strong>{goal.owner}</strong></span>
                <span>Due: <strong>{goal.due}</strong></span>
                <span>Priority: <strong>{goal.priority}</strong></span>
            </div>
            {editing ? (
                <div className={cx('goalProgressEdit')}>
                    <label className={cx('formField')}>
                        <span>Progress: {value}%</span>
                        <input type="range" min="0" max="100" step="5" value={value} onChange={(event) => setValue(Number(event.target.value))} />
                    </label>
                    <div className={cx('goalProgressActions')}>
                        <button type="button" className={cx('btnGhost')} onClick={() => { setValue(goal.progress); setEditing(false); }}>Cancel</button>
                        <button type="button" className={cx('btnPrimary')} onClick={save}>Save</button>
                    </div>
                </div>
            ) : (
                <div className={cx('goalProgressRow')}>
                    <ProgressBar value={goal.progress} tone={goal.status === 'At Risk' ? 'warning' : 'primary'} label="Progress" />
                    <button type="button" className={cx('btnGhost')} onClick={() => setEditing(true)} aria-label={`Update progress for ${goal.title}`}>
                        <i className="fas fa-sliders" aria-hidden="true" />Update
                    </button>
                </div>
            )}
        </article>
    );
}

function Reviews({ reviews, onOpen }) {
    return reviews.length ? <div className={cx('reviewGrid')}>{reviews.map((review) => <article className={cx('reviewCard')} key={review.id}><div className={cx('reviewCardHeader')}><div><strong>{review.employee}</strong><p>{review.cycle}</p></div>{review.score ? <span className={cx('rating')}><i className="fas fa-star" aria-hidden="true" /> {review.score}/5</span> : <StatusBadge status={review.status} />}</div><p>Reviewer: {review.reviewer}</p><p>{review.date}</p><button type="button" className={cx('btnGhost', 'btnBlock')} onClick={() => onOpen(review.id)}>View review</button></article>)}</div> : <EmptyState title="No reviews available" description="Review cycles will appear here when they are created." icon="fas fa-star" />;
}

/** KPI table with target vs current comparison. */
function KpiList({ kpis }) {
    if (!kpis?.length) return <EmptyState title="No KPIs defined" description="Key performance indicators will appear here once they are defined." icon="fas fa-gauge-high" />;
    return (
        <div className={cx('dataTableWrap')}>
            <table className={cx('dataTable')}>
                <thead>
                    <tr><th>KPI</th><th>Owner</th><th>Department</th><th>Current</th><th>Target</th><th>Trend</th><th>Status</th></tr>
                </thead>
                <tbody>
                    {kpis.map((kpi) => {
                        const reached = kpi.current >= kpi.target;
                        return (
                            <tr key={kpi.id}>
                                <td><strong>{kpi.name}</strong></td>
                                <td>{kpi.owner}</td>
                                <td>{kpi.department}</td>
                                <td>{kpi.current}{kpi.unit}</td>
                                <td>{kpi.target}{kpi.unit}</td>
                                <td>
                                    <span className={cx(reached ? 'trendUp' : 'trendDown')}>
                                        <i className={cx(reached ? 'fas fa-arrow-trend-up' : 'fas fa-arrow-trend-down')} aria-hidden="true" />
                                        {kpi.trend > 0 ? '+' : ''}{kpi.trend}
                                    </span>
                                </td>
                                <td><StatusBadge status={kpi.status} /></td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function ReviewDetailModal({ review, loading, onClose }) {
    if (!loading && !review) return null;
    return (
        <Modal open={loading || Boolean(review)} size="lg" title={review ? `${review.employee} · ${review.cycle}` : 'Performance review'} description={review ? `Reviewed by ${review.reviewer} on ${review.date}` : 'Loading review details'} onClose={onClose}>
            {loading || !review ? <LoadingState rows={4} /> : (
                <>
                    <div className={cx('profileSummary')}>
                        <MetricMini label="Overall score" value={review.score ? `${review.score}/5` : 'Pending'} tone="success" />
                        <MetricMini label="Status" value={review.status} tone="info" />
                        <MetricMini label="Reviewer" value={review.reviewer} tone="primary" />
                    </div>
                    {review.score ? (
                        <>
                            <h3 className={cx('infoSectionTitle')}>Strengths</h3>
                            <p className={cx('reviewNarrative')}>{review.strengths || 'No strengths were recorded for this cycle.'}</p>
                            <h3 className={cx('infoSectionTitle')}>Areas to improve</h3>
                            <p className={cx('reviewNarrative')}>{review.improvements || 'No improvement notes were recorded for this cycle.'}</p>
                        </>
                    ) : (
                        <EmptyState title="Review not completed" description="This review is still waiting for the manager to submit feedback." icon="fas fa-hourglass-half" />
                    )}
                </>
            )}
        </Modal>
    );
}

function MetricMini({ label, value, tone = 'primary' }) {
    return <div className={cx('metricMini', `mini-${tone}`)}><span>{label}</span><strong>{value}</strong></div>;
}


function Feedback({ items }) {
    return items?.length ? <div className={cx('feedbackGrid')}>{items.map((item) => <article className={cx('feedbackCard')} key={item.id}><i className={item.tone === 'quote' ? 'fas fa-quote-left' : 'fas fa-lightbulb'} aria-hidden="true" /><p>{item.text}</p><strong>{item.author} · {item.subject}</strong></article>)}</div> : <EmptyState title="No feedback yet" description="Feedback will appear here when it is available." icon="fas fa-comment-dots" />;
}
