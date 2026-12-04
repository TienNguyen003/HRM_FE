import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';

import routes from '../../../config/routes';
import { cvAssessmentService } from '../../../services/cvAssessmentService';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, LoadingState, MetricCard, Modal, PageHeader, ProgressBar, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

export default function CandidateScoring() {
    const { t } = useTranslation(['cvAssessment', 'translation']);
    const { candidateId } = useParams();

    const [assessments, setAssessments] = useState([]);
    const [assessmentId, setAssessmentId] = useState('');
    const [requirements, setRequirements] = useState([]);
    const [scores, setScores] = useState({});
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [promoteOpen, setPromoteOpen] = useState(false);
    const [positions, setPositions] = useState([]);
    const [promoteForm, setPromoteForm] = useState({ positionId: '', stage: 'Applied', name: '', email: '', phone: '', recruitmentCandidateId: '' });
    const [promoting, setPromoting] = useState(false);

    const loadAssessments = useCallback(async () => {
        try {
            const items = await cvAssessmentService.getAssessments();
            setAssessments(items);
            setAssessmentId((current) => current || String(items[0]?.id ?? ''));
        } catch (loadError) {
            toast.error(t('scoring.loadError'));
        }
    }, [t]);

    useEffect(() => {
        loadAssessments();
    }, [loadAssessments]);

    useEffect(() => {
        hrmService.getPositions().then((data) => {
            setPositions(Array.isArray(data) ? data : data?.items || data?.positions || []);
        }).catch(() => setPositions([]));
    }, []);

    const openPromote = () => {
        setPromoteForm({
            positionId: summary?.positionId || '',
            stage: summary?.passed ? 'Screening' : 'Applied',
            name: '',
            email: '',
            phone: '',
            recruitmentCandidateId: '',
        });
        setPromoteOpen(true);
    };

    const submitPromote = async (event) => {
        event.preventDefault();
        if (!promoteForm.positionId) {
            toast.error(t('list.promotePositionRequired'));
            return;
        }
        setPromoting(true);
        try {
            const payload = {
                positionId: promoteForm.positionId,
                stage: promoteForm.stage || 'Applied',
                name: promoteForm.name || undefined,
                email: promoteForm.email || undefined,
                phone: promoteForm.phone || undefined,
                source: 'CV Screening',
            };
            if (promoteForm.recruitmentCandidateId?.trim()) {
                payload.recruitmentCandidateId = promoteForm.recruitmentCandidateId.trim();
            }
            const res = await cvAssessmentService.promoteScreeningCandidate(candidateId, payload);
            setSummary((current) => ({ ...(current || {}), recruitmentCandidateId: res?.recruitmentCandidateId || current?.recruitmentCandidateId }));
            setPromoteOpen(false);
            toast.success(res?.idempotent ? t('list.promoteAlreadyLinked') : t('list.promoteSuccess'));
        } catch {
            toast.error(t('list.promoteError'));
        } finally {
            setPromoting(false);
        }
    };

    useEffect(() => {
        let active = true;
        if (!candidateId) {
            setLoading(false);
            return undefined;
        }
        setLoading(true);
        cvAssessmentService.getCandidateScores(candidateId)
            .then((data) => {
                if (!active) return;
                setSummary(data || null);
                const next = {};
                (data?.scores || []).forEach((item) => {
                    next[item.requirementId] = { score: item.score ?? '', comment: item.comment || '' };
                });
                setScores(next);
                if (data?.assessmentId) setAssessmentId(String(data.assessmentId));
            })
            .catch(() => { if (active) toast.error(t('scoring.loadError')); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [candidateId, t]);

    useEffect(() => {
        let active = true;
        if (!assessmentId) {
            setRequirements([]);
            return undefined;
        }
        cvAssessmentService.getRequirements(assessmentId)
            .then((items) => { if (active) setRequirements(items); })
            .catch(() => { if (active) setRequirements([]); });
        return () => { active = false; };
    }, [assessmentId]);

    const updateScore = (requirementId, field, value) => {
        setScores((current) => ({
            ...current,
            [requirementId]: { ...(current[requirementId] || {}), [field]: value },
        }));
    };

    const totalScore = useMemo(() => {
        const entered = requirements.reduce((sum, requirement) => {
            const value = Number(scores[requirement.id]?.score);
            return sum + (Number.isFinite(value) ? Math.max(0, value) : 0);
        }, 0);
        return Number.isFinite(summary?.totalScore) ? summary.totalScore : entered;
    }, [requirements, scores, summary]);

    const maxScore = useMemo(() => {
        const fromRequirements = requirements.reduce((sum, requirement) => sum + (Number(requirement.weight) || 0), 0);
        return Number.isFinite(summary?.maxScore) ? summary.maxScore : fromRequirements;
    }, [requirements, summary]);

    const percentage = useMemo(() => {
        if (Number.isFinite(summary?.percentage)) return summary.percentage;
        if (!maxScore) return 0;
        return Math.round((totalScore / maxScore) * 100);
    }, [summary, totalScore, maxScore]);

    const saveScores = async (event) => {
        event.preventDefault();
        if (!assessmentId) {
            toast.error(t('scoring.selectAssessment'));
            return;
        }
        const payload = requirements.map((requirement) => {
            const value = scores[requirement.id]?.score;
            return {
                requirementId: requirement.id,
                score: value === '' || value === undefined || value === null ? 0 : Number(value),
                comment: scores[requirement.id]?.comment || '',
            };
        });
        const invalid = payload.some((item) => {
            const requirement = requirements.find((entry) => entry.id === item.requirementId);
            const weight = Number(requirement?.weight) || 0;
            return !Number.isFinite(item.score) || item.score < 0 || item.score > weight;
        });
        if (invalid) {
            toast.error(t('scoring.invalidScore'));
            return;
        }
        setSaving(true);
        try {
            setSummary(await cvAssessmentService.saveCandidateScores(candidateId, { assessmentId, scores: payload }));
            toast.success(t('scoring.saved'));
        } catch (saveError) {
            if (saveError?.code === 'CV_SCORE_INVALID') toast.error(t('scoring.invalidScore'));
            else if (saveError?.code === 'CV_ASSESSMENT_NOT_FOUND') toast.error(t('scoring.assessmentNotFound'));
            else toast.error(t('scoring.saveError'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('scoring.eyebrow')}
                title={t('scoring.title')}
                description={t('scoring.description')}
                actions={(
                    <div className={cx('tableActions')}>
                        <Link className={cx('btnSecondary')} to={routes.listcv}>{t('screening.viewScreeningRecords')}</Link>
                        {summary?.recruitmentCandidateId ? (
                            <span className="statusBadge status-success"><i className="fas fa-link" aria-hidden="true" /> {summary.recruitmentCandidateId}</span>
                        ) : (
                            <button type="button" className={cx('btnPrimary')} onClick={openPromote}><i className="fas fa-user-plus" aria-hidden="true" />{t('list.promote')}</button>
                        )}
                    </div>
                )}
            />

            <div className={cx('metricGrid')}>
                <MetricCard label={t('scoring.totalScore')} value={totalScore} icon="fas fa-star" tone="primary" />
                <MetricCard label={t('scoring.maxScore')} value={maxScore} icon="fas fa-chart-line" tone="info" />
                <MetricCard label={t('scoring.percentage')} value={`${percentage}%`} icon="fas fa-percent" tone="success" />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('scoring.candidate', { id: candidateId })}</h2><p>{t('scoring.description')}</p></div>
                    <label className={cx('selectField')}>
                        <span>{t('scoring.assessment')}</span>
                        <LibrarySelect value={assessmentId} onChange={(event) => { setAssessmentId(event.target.value); setScores({}); setSummary(null); }}>
                            <option value="">{t('scoring.selectAssessment')}</option>
                            {assessments.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                        </LibrarySelect>
                    </label>
                </div>

                {loading ? <LoadingState rows={5} /> : requirements.length === 0 ? (
                    <EmptyState title={t('scoring.noRequirements')} icon="fas fa-list-check" />
                ) : (
                    <form className={cx('formGrid')} onSubmit={saveScores}>
                        {requirements.map((requirement) => {
                            const weight = Number(requirement.weight) || 1;
                            return (
                                <div className={cx('formField', 'formFieldFull')} key={requirement.id}>
                                    <span>{requirement.title} · {t('scoring.score', { max: weight })}</span>
                                    <div className={cx('toolbar')}>
                                        <input
                                            type="number"
                                            min="0"
                                            max={weight}
                                            step="0.5"
                                            value={scores[requirement.id]?.score ?? ''}
                                            onChange={(event) => updateScore(requirement.id, 'score', event.target.value)}
                                        />
                                        <input
                                            type="text"
                                            placeholder={t('scoring.comment')}
                                            value={scores[requirement.id]?.comment ?? ''}
                                            onChange={(event) => updateScore(requirement.id, 'comment', event.target.value)}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                        <div className={cx('formActions')}>
                            <button type="submit" className={cx('btnPrimary')} disabled={saving}>
                                {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                                {saving ? t('scoring.saving') : t('scoring.save')}
                            </button>
                        </div>
                    </form>
                )}
                <ProgressBar value={percentage} tone="primary" label={t('scoring.percentage')} />
            </section>

            <Modal
                open={promoteOpen}
                title={t('list.promoteTitle')}
                description={t('list.promoteDescription')}
                onClose={() => setPromoteOpen(false)}
                footer={(
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setPromoteOpen(false)} disabled={promoting}>{t('actions.cancel', { ns: 'translation' })}</button>
                        <button type="submit" form="promote-scoring-form" className={cx('btnPrimary')} disabled={promoting}>
                            {promoting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            {t('list.promoteConfirm')}
                        </button>
                    </>
                )}
            >
                <form id="promote-scoring-form" className={cx('formGrid')} onSubmit={submitPromote}>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>{t('list.promotePosition')} *</span>
                        <LibrarySelect value={promoteForm.positionId} onChange={(event) => setPromoteForm((c) => ({ ...c, positionId: event.target.value }))}>
                            <option value="">{t('list.promoteSelectPosition')}</option>
                            {positions.map((pos) => <option key={pos.id} value={pos.id}>{pos.title || pos.name || pos.id}</option>)}
                        </LibrarySelect>
                    </div>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>{t('list.promoteExistingCandidate')}</span>
                        <input value={promoteForm.recruitmentCandidateId} onChange={(event) => setPromoteForm((c) => ({ ...c, recruitmentCandidateId: event.target.value }))} placeholder="CAN-0001" />
                        <small className={cx('formHint')}>{t('list.promoteExistingCandidateHint')}</small>
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('list.promoteStage')}</span>
                        <LibrarySelect value={promoteForm.stage} onChange={(event) => setPromoteForm((c) => ({ ...c, stage: event.target.value }))}>
                            {['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </LibrarySelect>
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('list.promoteName')}</span>
                        <input value={promoteForm.name} onChange={(event) => setPromoteForm((c) => ({ ...c, name: event.target.value }))} />
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('list.columns.email')}</span>
                        <input value={promoteForm.email} onChange={(event) => setPromoteForm((c) => ({ ...c, email: event.target.value }))} />
                    </div>
                    <div className={cx('formField')}>
                        <span>{t('list.columns.phone')}</span>
                        <input value={promoteForm.phone} onChange={(event) => setPromoteForm((c) => ({ ...c, phone: event.target.value }))} />
                    </div>
                </form>
            </Modal>
        </div>
    );
}
