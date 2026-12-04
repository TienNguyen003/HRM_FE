import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';

import routes from '../../../config/routes';
import { cvAssessmentService } from '../../../services/cvAssessmentService';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, LoadingState, MetricCard, Modal, PageHeader, StatusBadge } from '../../hrm/common/ui';
import styles from '../../hrm/hrm-pages.module.scss';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

/** The backend may return `mandatory` as a boolean, 1/"1" or "true". */
const isMandatory = (requirement) => requirement?.mandatory === true
    || requirement?.mandatory === 1
    || String(requirement?.mandatory ?? '').toLowerCase() === 'true'
    || String(requirement?.mandatory ?? '') === '1';

export default function CheckCV() {
    const { t } = useTranslation(['cvAssessment', 'translation']);
    const inputFileRef = useRef(null);

    const [assessments, setAssessments] = useState([]);
    const [requirements, setRequirements] = useState([]);
    const [jobPostings, setJobPostings] = useState([]);
    const [positions, setPositions] = useState([]);
    const [assessmentId, setAssessmentId] = useState('');
    const [loading, setLoading] = useState(true);
    const [filtering, setFiltering] = useState(false);
    const [result, setResult] = useState(null);
    const [selectedFiles, setSelectedFiles] = useState([]);

    const [criteriaModalOpen, setCriteriaModalOpen] = useState(false);
    const [assessmentForm, setAssessmentForm] = useState({ title: '', jobId: '', positionId: '' });
    const [requirementForm, setRequirementForm] = useState({ title: '', keyword: '', weight: 1, mandatory: false });

    const loadMetadata = useCallback(async () => {
        setLoading(true);
        try {
            const [assessmentList, jobs, positionList] = await Promise.all([
                cvAssessmentService.getAssessments(),
                cvAssessmentService.getJobPostings(),
                hrmService.getPositions().catch(() => []),
            ]);
            setAssessments(assessmentList);
            setJobPostings(jobs);
            setPositions(Array.isArray(positionList) ? positionList : positionList?.items || positionList?.positions || []);
            setAssessmentId((current) => (current || String(assessmentList[0]?.id ?? '')));
        } catch (loadError) {
            toast.error(t('screening.error'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        loadMetadata();
    }, [loadMetadata]);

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

    const mandatoryRequirements = useMemo(() => requirements.filter(isMandatory), [requirements]);
    const optionalRequirements = useMemo(() => requirements.filter((item) => !isMandatory(item)), [requirements]);

    const handleFilter = async () => {
        if (!assessmentId) {
            toast.error(t('screening.selectAssessmentError'));
            return;
        }
        const files = selectedFiles;
        if (!files.length) {
            toast.error(t('screening.noFilesError'));
            return;
        }
        setFiltering(true);
        try {
            // The backend reads the criteria from the selected assessment; the
            // old client-built `data` payload is intentionally not sent.
            const selectedAssessment = assessments.find((item) => String(item.id) === String(assessmentId));
            const data = await cvAssessmentService.filterCv({ assessmentId, positionId: selectedAssessment?.positionId, files });
            setResult(data);
            toast.success(t('screening.success'));
        } catch (filterError) {
            toast.error(t('screening.error'));
        } finally {
            setFiltering(false);
        }
    };

    const createAssessment = async (event) => {
        event.preventDefault();
        try {
            const created = await cvAssessmentService.createAssessment({
                title: assessmentForm.title.trim(),
                jobId: assessmentForm.jobId ? Number(assessmentForm.jobId) : undefined,
                positionId: assessmentForm.positionId || undefined,
            });
            setAssessmentForm({ title: '', jobId: '', positionId: '' });
            await loadMetadata();
            const newId = created?.id ?? created?.assessmentId;
            if (newId) setAssessmentId(String(newId));
            toast.success(t('screening.created'));
        } catch (createError) {
            toast.error(t('screening.createError'));
        }
    };

    const createRequirement = async (event) => {
        event.preventDefault();
        if (!assessmentId) {
            toast.error(t('screening.selectAssessmentError'));
            return;
        }
        try {
            await cvAssessmentService.createRequirement({
                title: requirementForm.title.trim(),
                assessmentId: Number(assessmentId),
                keyword: requirementForm.keyword.trim(),
                weight: Number(requirementForm.weight) || 1,
                mandatory: Boolean(requirementForm.mandatory),
            });
            setRequirementForm({ title: '', keyword: '', weight: 1, mandatory: false });
            setRequirements(await cvAssessmentService.getRequirements(assessmentId));
            toast.success(t('screening.created'));
        } catch (createError) {
            toast.error(t('screening.createError'));
        }
    };

    const onChooseFiles = () => setSelectedFiles(Array.from(inputFileRef.current?.files || []));
    const onClearFiles = () => {
        if (inputFileRef.current) inputFileRef.current.value = '';
        setSelectedFiles([]);
        setResult(null);
    };

    const resultRows = Array.isArray(result) ? result : (Array.isArray(result?.candidates) ? result.candidates : []);

    const renderCriteria = (items, title) => (
        <div className={cx('infoCard')}>
            <div className={cx('sectionHeader')}>
                <div>
                    <h3>{title}</h3>
                    <p>{t('screening.criteriaCount', { count: items.length })}</p>
                </div>
            </div>
            {items.length === 0 ? (
                <p className={cx('formHint')}>{t('screening.noCriteria')}</p>
            ) : (
                <ul className={cx('criteriaList')}>
                    {items.map((item) => (
                        <li key={item.id}>
                            <strong>{item.title}</strong>
                            <span className={cx('formHint')}>
                                {t('screening.weight', { count: item.weight ?? 1 })}
                                {item.keyword ? ` · ${t('screening.keyword', { keyword: item.keyword })}` : ''}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('screening.eyebrow')}
                title={t('screening.title')}
                description={t('screening.description')}
                actions={<button type="button" className={cx('btnSecondary')} onClick={() => setCriteriaModalOpen(true)}>{t('screening.manageCriteria')}</button>}
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('screening.assessment')} value={assessments.length} detail={t('screening.selectAssessment')} icon="fas fa-list-check" tone="info" />
                <MetricCard label={t('screening.criteriaTitle')} value={requirements.length} detail={t('screening.criteriaCount', { count: requirements.length })} icon="fas fa-sliders" tone="primary" />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('screening.criteriaTitle')}</h2></div>
                    <label className={cx('selectField')}>
                        <span>{t('screening.assessment')}</span>
                        <LibrarySelect value={assessmentId} onChange={(event) => { setAssessmentId(event.target.value); setResult(null); }}>
                            <option value="">{t('screening.selectAssessment')}</option>
                            {assessments.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                        </LibrarySelect>
                    </label>
                </div>
                {loading ? <LoadingState rows={4} /> : (
                    <>
                        {renderCriteria(mandatoryRequirements, t('screening.mandatory'))}
                        {renderCriteria(optionalRequirements, t('screening.optional'))}
                    </>
                )}
            </section>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}><div><h2>{t('screening.uploadTitle')}</h2><p>{t('screening.fileHint')}</p></div></div>
                <input type="file" multiple hidden accept=".doc,.docx,.pdf,.txt" ref={inputFileRef} onChange={onChooseFiles} />
                <div className={cx('toolbar')}>
                    <button type="button" className={cx('btnSecondary')} onClick={() => inputFileRef.current?.click()}><i className="fas fa-file-arrow-up" aria-hidden="true" />{t('screening.chooseFiles')}</button>
                    {selectedFiles.length > 0 && <button type="button" className={cx('btnGhost')} onClick={onClearFiles}><i className="fas fa-xmark" aria-hidden="true" />{t('screening.clearFiles')}</button>}
                    <div className={cx('toolbarActions')}>
                        <button type="button" className={cx('btnPrimary')} onClick={handleFilter} disabled={filtering || loading || selectedFiles.length === 0}>
                            {filtering && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            {t('screening.filter')}
                        </button>
                    </div>
                </div>
                {selectedFiles.length > 0 ? (
                    <ul className={cx('chipRow')} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                        {selectedFiles.map((file, index) => (
                            <li className="statusBadge status-info" key={`${file.name}-${index}`}><i className="fas fa-file" aria-hidden="true" />{file.name}</li>
                        ))}
                    </ul>
                ) : (
                    <p className={cx('formHint')}>{t('screening.noFiles')}</p>
                )}
            </section>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div><h2>{t('screening.resultTitle')}</h2><p>{t('screening.resultDescription')}</p></div>
                    {resultRows.length > 0 && <Link className={cx('btnSecondary', 'btnSm')} to={routes.listcv}>{t('screening.viewScreeningRecords')}</Link>}
                </div>
                {!result ? (
                    <EmptyState title={t('screening.resultEmpty')} description={t('screening.resultEmptyHint')} icon="fas fa-file-circle-question" />
                ) : resultRows.length > 0 ? (
                    <div className={cx('dataTableWrap')}>
                        <table className={cx('dataTable')}>
                            <thead><tr>
                                <th>{t('screening.resultFile')}</th>
                                <th>{t('screening.resultStatus')}</th>
                                <th>{t('screening.resultScore')}</th>
                                <th>{t('list.columns.recruitment', { ns: 'cvAssessment' })}</th>
                                <th className={cx('actionsHead')}>{t('list.columns.actions', { ns: 'cvAssessment' })}</th>
                            </tr></thead>
                            <tbody>
                                {resultRows.map((row, index) => {
                                    const disqualifiedId = row.disqualifiedId ?? row.candidateId ?? row.id;
                                    const passed = row.passed;
                                    const scoreText = row.totalScore !== undefined && row.maxScore !== undefined
                                        ? `${row.totalScore}/${row.maxScore}${row.percentage !== undefined ? ` (${row.percentage}%)` : ''}`
                                        : (row.score ?? row.total ?? '—');
                                    return (
                                        <tr key={disqualifiedId || row.email || row.fileName || index}>
                                            <td>
                                                <strong>{row.fileName || row.name || row.email || row.candidateName || `#${index + 1}`}</strong>
                                                {row.email && row.fileName ? <div className={cx('formHint')}>{row.email}</div> : null}
                                            </td>
                                            <td>
                                                {passed === true ? <StatusBadge status="Approved">{t('screening.passed')}</StatusBadge>
                                                    : passed === false ? <StatusBadge status="Rejected">{t('screening.failed')}</StatusBadge>
                                                    : row.status !== undefined && row.status !== null
                                                        ? <StatusBadge status={{ 0: 'Pending', 1: 'Approved', 2: 'Rejected', 3: 'Cancelled' }[row.status] || 'Pending'}>{t(`list.statuses.${row.status}`, { defaultValue: String(row.status) })}</StatusBadge>
                                                        : '—'}
                                            </td>
                                            <td>{scoreText}</td>
                                            <td>
                                                {row.recruitmentCandidateId
                                                    ? <span className="statusBadge status-success">{row.recruitmentCandidateId}</span>
                                                    : <span className={cx('formHint')}>{t('list.notLinked', { ns: 'cvAssessment' })}</span>}
                                            </td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    {disqualifiedId ? (
                                                        <Link className={cx('tableAction')} to={routes.candidateScoring.replace(':candidateId', disqualifiedId)} aria-label={t('list.score', { ns: 'cvAssessment' })} title={t('list.score', { ns: 'cvAssessment' })}>
                                                            <i className="fas fa-star" aria-hidden="true" />
                                                        </Link>
                                                    ) : null}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <EmptyState title={t('screening.resultEmpty')} description={t('screening.resultEmptyHint')} icon="fas fa-file-circle-question" />
                )}
            </section>

            <Modal open={criteriaModalOpen} title={t('screening.criteriaManagerTitle')} onClose={() => setCriteriaModalOpen(false)}>
                <form className={cx('formGrid', 'formSection')} onSubmit={createAssessment}>
                    <h3 className={cx('formSectionTitle', 'formFieldFull')}>{t('screening.assessmentFormTitle')}</h3>
                    <label className={cx('formField')}>
                        <span>{t('screening.assessmentTitle')}</span>
                        <input value={assessmentForm.title} onChange={(event) => setAssessmentForm((current) => ({ ...current, title: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('screening.jobPosting')}</span>
                        <LibrarySelect value={assessmentForm.jobId} onChange={(event) => setAssessmentForm((current) => ({ ...current, jobId: event.target.value }))}>
                            <option value="">—</option>
                            {jobPostings.map((job) => <option key={job.id} value={job.id}>{job.title || job.name || job.id}</option>)}
                        </LibrarySelect>
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('screening.position')}</span>
                        <LibrarySelect value={assessmentForm.positionId} onChange={(event) => setAssessmentForm((current) => ({ ...current, positionId: event.target.value }))}>
                            <option value="">—</option>
                            {positions.map((pos) => <option key={pos.id} value={pos.id}>{pos.title || pos.name || pos.id}</option>)}
                        </LibrarySelect>
                    </label>
                    <div className={cx('formActions')}>
                        <button type="submit" className={cx('btnPrimary')}>{t('screening.createAssessment')}</button>
                    </div>
                </form>

                <form className={cx('formGrid', 'formSection')} onSubmit={createRequirement}>
                    <h3 className={cx('formSectionTitle', 'formFieldFull')}>{t('screening.requirementFormTitle')}</h3>
                    <label className={cx('formField')}>
                        <span>{t('screening.criterionTitle')}</span>
                        <input value={requirementForm.title} onChange={(event) => setRequirementForm((current) => ({ ...current, title: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('screening.criterionKeyword')}</span>
                        <input value={requirementForm.keyword} onChange={(event) => setRequirementForm((current) => ({ ...current, keyword: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('screening.criterionWeight')}</span>
                        <input type="number" min="1" max="10" value={requirementForm.weight} onChange={(event) => setRequirementForm((current) => ({ ...current, weight: event.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('screening.criterionMandatory')}</span>
                        <input type="checkbox" checked={requirementForm.mandatory} onChange={(event) => setRequirementForm((current) => ({ ...current, mandatory: event.target.checked }))} />
                    </label>
                    <div className={cx('formActions')}>
                        <button type="submit" className={cx('btnPrimary')}>{t('screening.createRequirement')}</button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
