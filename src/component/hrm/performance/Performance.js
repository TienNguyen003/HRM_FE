import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, ProgressBar, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

export default function Performance() {
    const { t } = useTranslation(['performance', 'translation']);
    const initialGoal = { title: '', owner: '', department: 'Engineering', due: '', priority: 'Medium', metric: '', target: '' };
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


    const tabs = [
        { id: 'goals', label: t('tabs.goals'), icon: 'fas fa-bullseye' },
        { id: 'kpis', label: t('tabs.kpis'), icon: 'fas fa-gauge-high' },
        { id: 'reviews', label: t('tabs.reviews'), icon: 'fas fa-star' },
        { id: 'feedback', label: t('tabs.feedback'), icon: 'fas fa-comment-dots' },
    ];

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
            setError(t('states.loadError'));
        } finally {
            setLoading(false);
        }
    }, [t]);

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
            setGoalError(t('validation.required'));
            return;
        }
        try {
            await hrmService.createGoal(goal);
            setGoal(initialGoal);
            setModalOpen(false);
            setGoalError('');
            toast.success(t('toasts.created'));
            await loadPerformance();
        } catch (createError) {
            toast.error(t('toasts.createError'));
        }
    };

    const openReview = async (id) => {
        setReviewLoading(true);
        try {
            setReview(await hrmService.getReviewById(id));
        } catch (reviewError) {
            toast.error(t('toasts.reviewLoadError'));
        } finally {
            setReviewLoading(false);
        }
    };

    const updateGoalProgress = async (id, progress) => {
        try {
            const updated = await hrmService.updateGoalProgress(id, progress);
            setData((current) => ({ ...current, goals: current.goals.map((goal) => (goal.id === id ? updated : goal)) }));
            toast.success(t('toasts.progressUpdated'));
        } catch (progressError) {
            toast.error(t('toasts.progressError'));
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                actions={<button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" aria-hidden="true" />{t('actions.createGoal')}</button>}
            />
            <div className={cx('metricGrid')}>
                <MetricCard label={t('metrics.activeGoals')} value={data.goals.length} detail={t('metrics.activeGoalsDetail')} icon="fas fa-bullseye" tone="info" />
                <MetricCard label={t('metrics.onTrack')} value={data.goals.filter((item) => item.status === 'On Track').length} detail={t('metrics.onTrackDetail')} icon="fas fa-arrow-trend-up" tone="success" />
                <MetricCard label={t('metrics.atRisk')} value={data.goals.filter((item) => item.status === 'At Risk').length} detail={t('metrics.atRiskDetail')} icon="fas fa-triangle-exclamation" tone="warning" />
                <MetricCard label={t('metrics.pendingReviews')} value={data.reviews.filter((item) => item.status === 'Pending').length} detail={t('metrics.pendingReviewsDetail')} icon="fas fa-star" tone="danger" />
            </div>
            <section className={cx('section')}>
                <Tabs items={tabs} activeTab={tab} onChange={setTab} label={t('aria.sections')} />
                <div className={cx('profileTabContent')}>
                    {loading ? <LoadingState rows={5} /> : error ? <ErrorState title={t('states.loadErrorTitle')} description={error} onRetry={loadPerformance} /> : tab === 'goals' ? <Goals goals={data.goals} onUpdateProgress={updateGoalProgress} /> : tab === 'kpis' ? <KpiList kpis={data.kpis} /> : tab === 'reviews' ? <Reviews reviews={data.reviews} onOpen={openReview} /> : <Feedback items={data.feedback} />}
                </div>
            </section>
            <Modal open={modalOpen} title={t('modal.title')} description={t('modal.description')} onClose={() => setModalOpen(false)} footer={<><button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>{t('actions.cancel')}</button><button type="submit" form="goal-form" className={cx('btnPrimary')}>{t('actions.save')}</button></>}>
                <form id="goal-form" className={cx('formGrid')} onSubmit={createGoal}>
                    <label className={cx('formField', 'formFieldFull')}><span>{t('form.goalTitle')}</span><input value={goal.title} onChange={(event) => setGoal((current) => ({ ...current, title: event.target.value }))} placeholder={t('form.goalTitlePlaceholder')} />{goalError && <small className={cx('formError')}>{goalError}</small>}</label>
                    <label className={cx('formField')}><span>{t('form.owner')}</span><input value={goal.owner} onChange={(event) => setGoal((current) => ({ ...current, owner: event.target.value }))} placeholder={t('form.ownerPlaceholder')} /></label>
                    <label className={cx('formField')}><span>{t('form.department')}</span><LibrarySelect value={goal.department} onChange={(event) => setGoal((current) => ({ ...current, department: event.target.value }))}>{(options.departments.length ? options.departments : ['Engineering', 'Product & Design', 'People & Culture', 'Finance', 'Executive']).map((item) => <option key={item}>{item}</option>)}</LibrarySelect></label>
                    <label className={cx('formField')}><span>{t('form.dueDate')}</span><input type="date" value={goal.due} onChange={(event) => setGoal((current) => ({ ...current, due: event.target.value }))} /></label>
                    <label className={cx('formField')}><span>{t('form.priority')}</span><LibrarySelect value={goal.priority} onChange={(event) => setGoal((current) => ({ ...current, priority: event.target.value }))}>{(options.priorities.length ? options.priorities : ['High', 'Medium', 'Low']).map((item) => <option key={item}>{item}</option>)}</LibrarySelect></label>
                </form>
            </Modal>
            <ReviewDetailModal review={review} loading={reviewLoading} onClose={() => setReview(null)} />
        </div>
    );
}


function Goals({ goals, onUpdateProgress }) {
    const { t } = useTranslation(['performance', 'translation']);
    return goals.length ? <div className={cx('goalList')}>{goals.map((item) => <GoalCard key={item.id} goal={item} onUpdateProgress={onUpdateProgress} />)}</div> : <EmptyState title={t('empty.goals.title')} description={t('empty.goals.description')} icon="fas fa-bullseye" />;
}

function GoalCard({ goal, onUpdateProgress }) {
    const { t } = useTranslation(['performance', 'translation']);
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
                <span>{t('goal.owner')}: <strong>{goal.owner}</strong></span>
                <span>{t('goal.due')}: <strong>{goal.due}</strong></span>
                <span>{t('goal.priority')}: <strong>{goal.priority}</strong></span>
            </div>
            {editing ? (
                <div className={cx('goalProgressEdit')}>
                    <label className={cx('formField')}>
                        <span>{t('goal.progressLabel', { value })}</span>
                        <input type="range" min="0" max="100" step="5" value={value} onChange={(event) => setValue(Number(event.target.value))} />
                    </label>
                    <div className={cx('goalProgressActions')}>
                        <button type="button" className={cx('btnGhost')} onClick={() => { setValue(goal.progress); setEditing(false); }}>{t('actions.cancel')}</button>
                        <button type="button" className={cx('btnPrimary')} onClick={save}>{t('actions.save')}</button>
                    </div>
                </div>
            ) : (
                <div className={cx('goalProgressRow')}>
                    <ProgressBar value={goal.progress} tone={goal.status === 'At Risk' ? 'warning' : 'primary'} label={t('goal.progress')} />
                    <button type="button" className={cx('btnGhost')} onClick={() => setEditing(true)} aria-label={t('goal.updateProgressAria', { title: goal.title })}>
                        <i className="fas fa-sliders" aria-hidden="true" />{t('actions.update')}
                    </button>
                </div>
            )}
        </article>
    );
}

function Reviews({ reviews, onOpen }) {
    const { t } = useTranslation(['performance', 'translation']);
    return reviews.length ? <div className={cx('reviewGrid')}>{reviews.map((review) => <article className={cx('reviewCard')} key={review.id}><div className={cx('reviewCardHeader')}><div><strong>{review.employee}</strong><p>{review.cycle}</p></div>{review.score ? <span className={cx('rating')}><i className="fas fa-star" aria-hidden="true" /> {review.score}/5</span> : <StatusBadge status={review.status} />}</div><p>{t('review.reviewerLine', { name: review.reviewer })}</p><p>{review.date}</p><button type="button" className={cx('btnGhost', 'btnBlock')} onClick={() => onOpen(review.id)}>{t('review.view')}</button></article>)}</div> : <EmptyState title={t('empty.reviews.title')} description={t('empty.reviews.description')} icon="fas fa-star" />;
}

/** KPI table with target vs current comparison. */
function KpiList({ kpis }) {
    const { t } = useTranslation(['performance', 'translation']);
    if (!kpis?.length) return <EmptyState title={t('empty.kpis.title')} description={t('empty.kpis.description')} icon="fas fa-gauge-high" />;
    return (
        <div className={cx('dataTableWrap')}>
            <table className={cx('dataTable')}>
                <thead>
                    <tr><th>{t('columns.kpi')}</th><th>{t('columns.owner')}</th><th>{t('columns.department')}</th><th>{t('columns.current')}</th><th>{t('columns.target')}</th><th>{t('columns.trend')}</th><th>{t('columns.status')}</th></tr>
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
    const { t } = useTranslation(['performance', 'translation']);
    if (!loading && !review) return null;
    return (
        <Modal open={loading || Boolean(review)} size="lg" title={review ? `${review.employee} · ${review.cycle}` : t('review.modalTitle')} description={review ? t('review.reviewedByOn', { reviewer: review.reviewer, date: review.date }) : t('review.loading')} onClose={onClose}>
            {loading || !review ? <LoadingState rows={4} /> : (
                <>
                    <div className={cx('profileSummary')}>
                        <MetricMini label={t('review.overallScore')} value={review.score ? `${review.score}/5` : t('review.pending')} tone="success" />
                        <MetricMini label={t('review.status')} value={review.status} tone="info" />
                        <MetricMini label={t('review.reviewer')} value={review.reviewer} tone="primary" />
                    </div>
                    {review.score ? (
                        <>
                            <h3 className={cx('infoSectionTitle')}>{t('review.strengths')}</h3>
                            <p className={cx('reviewNarrative')}>{review.strengths || t('review.noStrengths')}</p>
                            <h3 className={cx('infoSectionTitle')}>{t('review.improvements')}</h3>
                            <p className={cx('reviewNarrative')}>{review.improvements || t('review.noImprovements')}</p>
                        </>
                    ) : (
                        <EmptyState title={t('empty.review.title')} description={t('empty.review.description')} icon="fas fa-hourglass-half" />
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
    const { t } = useTranslation(['performance', 'translation']);
    return items?.length ? <div className={cx('feedbackGrid')}>{items.map((item) => <article className={cx('feedbackCard')} key={item.id}><i className={item.tone === 'quote' ? 'fas fa-quote-left' : 'fas fa-lightbulb'} aria-hidden="true" /><p>{item.text}</p><strong>{item.author} · {item.subject}</strong></article>)}</div> : <EmptyState title={t('empty.feedback.title')} description={t('empty.feedback.description')} icon="fas fa-comment-dots" />;
}