import classNames from 'classnames/bind';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import routes from '../../../config/routes';
import { cvAssessmentService } from '../../../services/cvAssessmentService';
import { hrmService } from '../../../services/hrmService';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, StatusBadge } from '../../hrm/common/ui';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

const STATUS_TONE = { 0: 'Pending', 1: 'Approved', 2: 'Rejected', 3: 'Cancelled' };
const STAGE_TONE = { 0: 'Pending', 1: 'Screening', 2: 'Interview', 3: 'Offer', 4: 'Rejected' };

export default function Listcv() {
    const { t } = useTranslation(['cvAssessment', 'translation']);
    const { hasPermission } = useAuth();
    const canManage = hasPermission(['CV_EDIT', 'REC_EDIT']);

    const [items, setItems] = useState([]);
    const [page, setPage] = useState(null);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [stage, setStage] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [backfilling, setBackfilling] = useState(false);

    const [promoteItem, setPromoteItem] = useState(null);
    const [positions, setPositions] = useState([]);
    const [promoteForm, setPromoteForm] = useState({ positionId: '', stage: 'Applied', name: '', email: '', phone: '', recruitmentCandidateId: '' });
    const [promoting, setPromoting] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await cvAssessmentService.getScreeningCandidates({
                pageNumber: 1,
                pageSize: 50,
                keyword: search.trim() || undefined,
                status: status || undefined,
                stage: stage || undefined,
            });
            const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
            setItems(list);
            setPage(data?.page || null);
        } catch {
            setError(t('list.loadError'));
        } finally {
            setLoading(false);
        }
    }, [search, status, stage, t]);

    useEffect(() => { load(); }, [load]);

    useEffect(() => {
        hrmService.getPositions().then((data) => {
            const list = Array.isArray(data) ? data : data?.items || data?.positions || [];
            setPositions(list);
        }).catch(() => setPositions([]));
    }, []);

    const hasFilters = Boolean(search.trim() || status || stage);
    const scoredCount = useMemo(() => items.filter((item) => item.latestScore?.totalScore !== undefined || item.totalScore !== undefined).length, [items]);
    const linkedCount = useMemo(() => items.filter((item) => item.recruitmentCandidateId).length, [items]);

    const clear = () => { setSearch(''); setStatus(''); setStage(''); };

    const openPromote = (item) => {
        setPromoteItem(item);
        setPromoteForm({
            positionId: item.positionId || '',
            stage: 'Applied',
            name: item.name || item.email || '',
            email: item.email || '',
            phone: item.phone || '',
            recruitmentCandidateId: '',
        });
    };

    const submitPromote = async (event) => {
        event.preventDefault();
        if (!promoteItem) return;
        const disqualifiedId = promoteItem.disqualifiedId ?? promoteItem.id;
        if (!disqualifiedId) return;
        if (!promoteForm.positionId && !promoteItem.positionId) {
            toast.error(t('list.promotePositionRequired'));
            return;
        }
        setPromoting(true);
        try {
            const payload = {
                positionId: promoteForm.positionId || promoteItem.positionId,
                stage: promoteForm.stage || 'Applied',
                name: promoteForm.name || undefined,
                email: promoteForm.email || undefined,
                phone: promoteForm.phone || undefined,
                source: 'CV Screening',
            };
            if (promoteForm.recruitmentCandidateId?.trim()) {
                payload.recruitmentCandidateId = promoteForm.recruitmentCandidateId.trim();
            }
            const res = await cvAssessmentService.promoteScreeningCandidate(disqualifiedId, payload);
            toast.success(res?.idempotent ? t('list.promoteAlreadyLinked') : t('list.promoteSuccess'));
            setPromoteItem(null);
            await load();
        } catch {
            toast.error(t('list.promoteError'));
        } finally {
            setPromoting(false);
        }
    };

    const handleBackfill = async () => {
        setBackfilling(true);
        try {
            const res = await cvAssessmentService.backfillScreeningLinks();
            toast.success(t('list.backfillResult', {
                linked: res?.linked ?? 0,
                ambiguous: res?.ambiguous ?? 0,
                skipped: res?.skipped ?? 0,
            }));
            await load();
        } catch {
            toast.error(t('list.backfillError'));
        } finally {
            setBackfilling(false);
        }
    };

    const statusBadge = (item) => {
        const code = String(item.status ?? 0);
        return <StatusBadge status={STATUS_TONE[item.status] || 'Pending'}>{t(`list.statuses.${code}`, { defaultValue: code })}</StatusBadge>;
    };

    const stageBadge = (item) => {
        const code = String(item.stage ?? 0);
        return <StatusBadge status={STAGE_TONE[item.stage] || 'Pending'}>{t(`list.stages.${code}`, { defaultValue: code })}</StatusBadge>;
    };

    const scoreValue = (item) => item.latestScore?.totalScore ?? item.totalScore ?? item.score ?? '—';

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('list.eyebrow')}
                title={t('list.title')}
                description={t('list.subtitle')}
                actions={(
                    <div className={cx('tableActions')}>
                        {canManage && (
                            <button type="button" className={cx('btnSecondary')} onClick={handleBackfill} disabled={backfilling || loading}>
                                {backfilling ? <i className="fas fa-spinner fa-spin" aria-hidden="true" /> : <i className="fas fa-link" aria-hidden="true" />}
                                {t('list.backfill')}
                            </button>
                        )}
                        <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}>
                            <i className="fas fa-rotate" aria-hidden="true" />{t('list.refresh')}
                        </button>
                    </div>
                )}
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('list.metrics.total.label')} value={items.length} detail={t('list.metrics.total.detail')} icon="fas fa-users" tone="info" />
                <MetricCard label={t('list.metrics.scored.label')} value={scoredCount} detail={t('list.metrics.scored.detail')} icon="fas fa-star" tone="success" />
                <MetricCard label={t('list.metrics.linked.label')} value={linkedCount} detail={t('list.metrics.linked.detail')} icon="fas fa-link" tone="primary" />
            </div>

            <section className={cx('section')}>
                <div className={cx('toolbar')}>
                    <label className={cx('formField')}>
                        <span>{t('list.search')}</span>
                        <input type="search" value={search} placeholder={t('list.searchPlaceholder')} onChange={(event) => setSearch(event.target.value)} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('list.columns.status')}</span>
                        <LibrarySelect value={status} onChange={(event) => setStatus(event.target.value)}>
                            <option value="">{t('list.allStatuses')}</option>
                            {[0, 1, 2, 3].map((code) => <option key={code} value={code}>{t(`list.statuses.${code}`)}</option>)}
                        </LibrarySelect>
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('list.columns.stage')}</span>
                        <LibrarySelect value={stage} onChange={(event) => setStage(event.target.value)}>
                            <option value="">{t('list.allStages')}</option>
                            {[0, 1, 2, 3, 4].map((code) => <option key={code} value={code}>{t(`list.stages.${code}`)}</option>)}
                        </LibrarySelect>
                    </label>
                    {hasFilters && <div className={cx('toolbarActions')}><button type="button" className={cx('btnGhost')} onClick={clear}><i className="fas fa-xmark" aria-hidden="true" />{t('list.clearFilters')}</button></div>}
                </div>

                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title={t('list.loadErrorTitle')} description={error} onRetry={load} />
                ) : items.length === 0 ? (
                    <EmptyState
                        title={t('list.emptyTitle')}
                        description={t('list.emptyDescription')}
                        icon="fas fa-user-slash"
                        action={hasFilters ? <button type="button" className={cx('btnSecondary')} onClick={clear}>{t('list.clearFilters')}</button> : null}
                    />
                ) : (
                    <div className={cx('dataTableWrap')}>
                        <table className={cx('dataTable')}>
                            <thead>
                                <tr>
                                    <th>{t('list.columns.email')}</th>
                                    <th>{t('list.columns.phone')}</th>
                                    <th>{t('list.columns.status')}</th>
                                    <th>{t('list.columns.stage')}</th>
                                    <th>{t('list.columns.score')}</th>
                                    <th>{t('list.columns.recruitment')}</th>
                                    <th className={cx('actionsHead')}>{t('list.columns.actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item, index) => {
                                    const disqualifiedId = item.disqualifiedId ?? item.id;
                                    return (
                                        <tr key={disqualifiedId || item.email || index}>
                                            <td>
                                                <strong>{item.email || '—'}</strong>
                                                <div className={cx('formHint')}>{item.positionId || item.jobPostingId || item.dob || '—'}</div>
                                            </td>
                                            <td>{item.phone || '—'}</td>
                                            <td>{statusBadge(item)}</td>
                                            <td>{stageBadge(item)}</td>
                                            <td>{scoreValue(item)}</td>
                                            <td>
                                                {item.recruitmentCandidateId
                                                    ? <span className="statusBadge status-success">{item.recruitmentCandidateId}</span>
                                                    : <span className={cx('formHint')}>{t('list.notLinked')}</span>}
                                            </td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    {item.linkFile && <a className={cx('tableAction')} href={item.linkFile} target="_blank" rel="noreferrer" aria-label={t('list.viewFile')} title={t('list.viewFile')}><i className="fas fa-file-arrow-down" aria-hidden="true" /></a>}
                                                    <Link className={cx('tableAction')} to={routes.candidateScoring.replace(':candidateId', disqualifiedId)} aria-label={t('list.score')} title={t('list.score')}><i className="fas fa-star" aria-hidden="true" /></Link>
                                                    {!item.recruitmentCandidateId && canManage && (
                                                        <button type="button" className={cx('tableAction')} onClick={() => openPromote(item)} aria-label={t('list.promote')} title={t('list.promote')}>
                                                            <i className="fas fa-user-plus" aria-hidden="true" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <Modal
                open={Boolean(promoteItem)}
                title={t('list.promoteTitle')}
                description={t('list.promoteDescription')}
                onClose={() => setPromoteItem(null)}
                footer={(
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setPromoteItem(null)} disabled={promoting}>{t('actions.cancel', { ns: 'translation' })}</button>
                        <button type="submit" form="promote-screening-form" className={cx('btnPrimary')} disabled={promoting}>
                            {promoting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            {t('list.promoteConfirm')}
                        </button>
                    </>
                )}
            >
                <form id="promote-screening-form" className={cx('formGrid')} onSubmit={submitPromote}>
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
