import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import routes from '../../../config/routes';
import { hrmService, isFormulaNotExistedError } from '../../../services/hrmService';
import { useAuth } from '../../../untils/AuthContext';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

const toFormulaId = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};

export default function EmployeeProfile() {
    const { t } = useTranslation(['employeeProfile', 'translation']);
    const { id } = useParams();
    const navigate = useNavigate();
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);
    const [employee, setEmployee] = useState(null);
    const [formulaOptions, setFormulaOptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [tab, setTab] = useState('overview');
    const [editOpen, setEditOpen] = useState(false);
    const [editForm, setEditForm] = useState({ name: '', position: '', department: '', phone: '', formulaId: '' });
    const [editErrors, setEditErrors] = useState({});
    const [documentTarget, setDocumentTarget] = useState(null);
    const [removingDocument, setRemovingDocument] = useState(false);
    const [uploadOpen, setUploadOpen] = useState(false);
    const [uploadForm, setUploadForm] = useState({ name: '', type: 'Contract', size: '1.0 MB', expires: '' });
    const [uploadError, setUploadError] = useState('');
    const [submittingUpload, setSubmittingUpload] = useState(false);

    const tabItems = [
        { id: 'overview', label: t('tabItems.overview'), icon: 'fas fa-user' },
        { id: 'attendance', label: t('tabItems.attendance'), icon: 'fas fa-calendar-check' },
        { id: 'leave', label: t('tabItems.leave'), icon: 'fas fa-plane' },
        { id: 'documents', label: t('tabItems.documents'), icon: 'fas fa-file' },
        { id: 'activity', label: t('tabItems.activity'), icon: 'fas fa-clock-rotate-left' },
    ];

    const loadEmployee = useCallback(async () => {
        const result = await hrmService.getEmployeeById(id);
        setEmployee(result);
        return result;
    }, [id]);

    const submitDocument = async (event) => {
        event.preventDefault();
        if (!uploadForm.name.trim()) {
            setUploadError(t('documentNameRequired'));
            return;
        }
        setSubmittingUpload(true);
        try {
            await hrmService.addEmployeeDocument(id, uploadForm);
            toast.success(t('documentUploadedSuccessfully'));
            setUploadOpen(false);
            setUploadForm({ name: '', type: 'Contract', size: '1.0 MB', expires: '' });
            setUploadError('');
            await loadEmployee();
        } catch (uploadError) {
            setUploadError(t('unableToUploadDocument'));
        } finally {
            setSubmittingUpload(false);
        }
    };

    const confirmRemoveDocument = async () => {
        if (!documentTarget) return;
        setRemovingDocument(true);
        try {
            await hrmService.removeEmployeeDocument(id, documentTarget.id);
            toast.success(t('documentRemoved'));
            setDocumentTarget(null);
            await loadEmployee();
        } catch (removeError) {
            toast.error(t('unableToRemoveDocument'));
        } finally {
            setRemovingDocument(false);
        }
    };

    const openEdit = () => {
        setEditForm({
            name: employee?.name || '',
            position: employee?.position || '',
            department: employee?.department || '',
            phone: employee?.phone || '',
            formulaId: employee?.formulaId ?? '',
        });
        setEditErrors({});
        setEditOpen(true);
    };

    const updateEditField = (event) => {
        const { name, value } = event.target;
        setEditForm((current) => ({ ...current, [name]: value }));
        setEditErrors((current) => ({ ...current, [name]: '' }));
    };

    const submitEdit = async (event) => {
        event.preventDefault();
        const errors = {};
        if (!editForm.name.trim()) errors.name = t('employeeNameRequired');
        if (!editForm.position.trim()) errors.position = t('positionRequired');
        if (editForm.phone && !/^[+\d\s().-]{7,}$/.test(editForm.phone)) errors.phone = t('validPhoneNumber');
        setEditErrors(errors);
        if (Object.keys(errors).length) return;
        const payload = {
            name: editForm.name,
            position: editForm.position,
            department: editForm.department,
            phone: editForm.phone,
        };
        const nextFormulaId = toFormulaId(editForm.formulaId);
        if (nextFormulaId !== undefined) {
            const previousFormulaId = employee?.formulaId ?? null;
            // Omit an unchanged formulaId so the backend keeps the assignment.
            if (nextFormulaId !== previousFormulaId) payload.formulaId = nextFormulaId;
        }
        try {
            const updated = await hrmService.updateEmployee(id, payload);
            if (!updated) {
                setEditErrors({ form: t('employeeCouldNotBeUpdated') });
                return;
            }
            setEmployee((current) => ({ ...current, ...updated }));
            setEditOpen(false);
            toast.success(t('employeeProfileUpdated'));
        } catch (updateError) {
            if (isFormulaNotExistedError(updateError)) toast.error(t('formulaNotExisted'));
            else setEditErrors({ form: t('employeeCouldNotBeUpdated') });
        }
    };

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        if (!checkRolePermission(permissions, 'USER_VIEW')) {
            navigate('/404');
            return;
        }
        let active = true;
        setLoading(true);
        setError('');
        hrmService.getEmployeeById(id).then((result) => {
            if (!active) return;
            setEmployee(result);
            setLoading(false);
        }).catch(() => {
            if (!active) return;
            setError(t('unableToLoadEmployeeProfile'));
            setLoading(false);
        });
        return () => { active = false; };
    }, [checkRolePermission, id, navigate, permissions, redirectLogin, state.isAuthenticated]);

    useEffect(() => {
        if (!state.isAuthenticated) return undefined;
        let active = true;
        hrmService.getSalaryFormulaOptions().then((list) => {
            if (active) setFormulaOptions(list || []);
        }).catch(() => {
            // The current assignment is still shown even if the catalogue cannot load.
        });
        return () => { active = false; };
    }, [state.isAuthenticated]);

    if (loading) return <div className={cx('hrmPage')}><LoadingState rows={7} /></div>;
    if (error) {
        return <div className={cx('hrmPage')}><ErrorState title={t('unableToLoadEmployeeProfile')} description={error} onRetry={() => loadEmployee()} /></div>;
    }
    if (!employee) {
        return <div className={cx('hrmPage')}><EmptyState title={t('employeeNotFound')} description={t('recordRemoved')} action={<button type="button" className={cx('btnPrimary')} onClick={() => navigate(-1)}>{t('actions.back')}</button>} icon="fas fa-user-slash" /></div>;
    }

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('peopleOperations')}
                title={t('employeeProfile')}
                description="A complete view of the employee record, job information and activity."
                actions={<button type="button" className={cx('btnSecondary')} onClick={() => navigate(-1)}><i className="fas fa-arrow-left" aria-hidden="true" />{t('actions.back')}</button>}
            />
            <section className={cx('profileHero')}>
                <span className={cx('avatar', 'avatarLarge')}>{employee.initials}</span>
                <div className={cx('profileHeroText')}>
                    <h1>{employee.name}</h1>
                    <p>{employee.position} · {employee.department}</p>
                    <div className={cx('profileMeta')}>
                        <StatusBadge status={employee.status} />
                        <span className={cx('statusBadge', 'status-neutral')}>{employee.employmentType}</span>
                        <span className={cx('statusBadge', 'status-neutral')}>{employee.id}</span>
                    </div>
                </div>
                <div className={cx('profileActions')}>
                    <button type="button" className={cx('btnPrimary')} onClick={openEdit}>
                        <i className="fas fa-pen" aria-hidden="true" />{t('actions.editProfile')}
                    </button>
                    <button type="button" className={cx('btnSecondary')} onClick={() => navigate('/checks')}>
                        <i className="fas fa-calendar-check" aria-hidden="true" />{t('actions.viewAttendance')}
                    </button>
                </div>
            </section>
            <section className={cx('section')}>
                <Tabs items={tabItems} activeTab={tab} onChange={setTab} label={t('employeeProfileSections')} />
                <div className={cx('profileTabContent')}>
                    {tab === 'overview' && <Overview employee={employee} />}
                    {tab === 'attendance' && <Attendance employee={employee} />}
                    {tab === 'leave' && <Leave employee={employee} />}
                    {tab === 'documents' && <Documents employee={employee} onRemove={setDocumentTarget} onAdd={() => setUploadOpen(true)} />}
                    {tab === 'activity' && <Activity employee={employee} />}
                </div>
            </section>
            <Modal open={editOpen} title={t('editProfile')} description={t('editProfileDescription')} onClose={() => setEditOpen(false)} footer={<><button type="button" className={cx('btnSecondary')} onClick={() => setEditOpen(false)}>{t('cancel')}</button><button type="submit" form="edit-employee-form" className={cx('btnPrimary')}>{t('saveChanges')}</button></>}>
                <form id="edit-employee-form" className={cx('formGrid')} onSubmit={submitEdit} noValidate>
                    <label className={cx('formField')}><span>{t('employeeName')}</span><input name="name" value={editForm.name} onChange={updateEditField} />{editErrors.name && <small className={cx('formError')}>{editErrors.name}</small>}</label>
                    <label className={cx('formField')}><span>{t('position')}</span><input name="position" value={editForm.position} onChange={updateEditField} />{editErrors.position && <small className={cx('formError')}>{editErrors.position}</small>}</label>
                    <label className={cx('formField')}><span>{t('department')}</span><LibrarySelect name="department" value={editForm.department} onChange={updateEditField}><option>Engineering</option><option>Product & Design</option><option>People & Culture</option><option>Finance</option><option>Executive</option></LibrarySelect></label>
                    <label className={cx('formField')}><span>{t('phone')}</span><input name="phone" value={editForm.phone} onChange={updateEditField} />{editErrors.phone && <small className={cx('formError')}>{editErrors.phone}</small>}</label>
                    <div className={cx('formField')}>
                        <span>{t('salaryFormula')}</span>
                        <LibrarySelect name="formulaId" value={editForm.formulaId ?? ''} onChange={updateEditField}>
                            <option value="">{t('defaultFormula')}</option>
                            {employee?.formulaId != null && !formulaOptions.some((formula) => String(formula.id) === String(employee.formulaId)) && (
                                <option value={employee.formulaId}>{employee.formulaName || t('missingFormula')}</option>
                            )}
                            {formulaOptions.map((formula) => <option key={formula.id} value={formula.id}>{formula.name}</option>)}
                        </LibrarySelect>
                        <small className={cx('formHint')}>
                            {t('formulaHint')}{' '}
                            <Link to={routes.salaryFormulas} target="_blank" rel="noreferrer">{t('manageFormulas')}</Link>
                        </small>
                    </div>
                    {editErrors.form && <p className={cx('formError', 'formFieldFull')}>{editErrors.form}</p>}
                </form>
            </Modal>
            <Modal
                open={uploadOpen}
                title={t('uploadDocument')}
                description={t('uploadDocumentDescription')}
                onClose={() => setUploadOpen(false)}
                footer={(
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setUploadOpen(false)} disabled={submittingUpload}>{t('cancel')}</button>
                        <button type="submit" form="upload-document-form" className={cx('btnPrimary')} disabled={submittingUpload}>
                            {submittingUpload && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}{t('upload')}
                        </button>
                    </>
                )}
            >
                <form id="upload-document-form" className={cx('formGrid')} onSubmit={submitDocument} noValidate>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>{t('fileName')}</span>
                        <input name="name" value={uploadForm.name} onChange={(event) => { setUploadForm((current) => ({ ...current, name: event.target.value })); setUploadError(''); }} placeholder={t('fileNamePlaceholder')} />
                        {uploadError && <small className={cx('formError')}>{uploadError}</small>}
                    </div>
                    <label className={cx('formField')}>
                        <span>{t('type')}</span>
                        <LibrarySelect name="type" value={uploadForm.type} onChange={(event) => setUploadForm((current) => ({ ...current, type: event.target.value }))}>
                            <option>Contract</option>
                            <option>Identity</option>
                            <option>Certificate</option>
                            <option>Other</option>
                        </LibrarySelect>
                    </label>
                    <div className={cx('formField')}>
                        <span>{t('size')}</span>
                        <input name="size" value={uploadForm.size} onChange={(event) => setUploadForm((current) => ({ ...current, size: event.target.value }))} />
                    </div>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>{t('expires')}</span>
                        <input type="date" name="expires" value={uploadForm.expires} onChange={(event) => setUploadForm((current) => ({ ...current, expires: event.target.value }))} />
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(documentTarget)}
                title={t('removeDocument')}
                message={t('removeDocumentMessage', { name: documentTarget?.name || 'This document' })}
                confirmLabel={t('removeDocumentConfirm')}
                loading={removingDocument}
                onConfirm={confirmRemoveDocument}
                onClose={() => setDocumentTarget(null)}
            />
        </div>
    );
}


function Overview({ employee }) {
    const { t } = useTranslation(['employeeProfile', 'translation']);
    return <div className={cx('overviewGrid')}>
        <InfoSection title={t('overview.personalInformation')} items={[ [t('overviewItems.employeeId'), employee.id], [t('overviewItems.fullName'), employee.name], [t('overviewItems.location'), employee.location], [t('overviewItems.employmentType'), employee.employmentType] ]} />
        <InfoSection title={t('overview.jobInformation')} items={[ [t('overviewItems.position'), employee.position], [t('overviewItems.department'), employee.department], [t('overviewItems.manager'), employee.manager], [t('overviewItems.joiningDate'), employee.joinedDate], [t('overviewItems.salaryFormula'), employee.formulaName || t('defaultFormula')] ]} />
        <InfoSection title={t('overview.contactInformation')} items={[ [t('overviewItems.email'), employee.email], [t('overviewItems.phone'), employee.phone], [t('overviewItems.attendanceRate'), `${employee.attendanceRate}%`], [t('overviewItems.leaveBalance'), `${employee.leaveBalance} days`] ]} />
        <InfoSection title={t('overview.organization')} items={[ [t('overviewItems.teamGoals'), employee.goals], [t('overviewItems.employmentStatus'), employee.status], [t('overviewItems.workLocation'), employee.location], [t('overviewItems.profileAccess'), 'HR & manager'] ]} />
    </div>;
}

function InfoSection({ title, items }) {
    return <section className={cx('infoCard')}><h2 className={cx('infoSectionTitle')}>{title}</h2><dl className={cx('infoGrid')}>{items.map(([label, value]) => <div className={cx('infoItem')} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>;
}

function Attendance({ employee }) {
    const { t } = useTranslation(['employeeProfile', 'translation']);
    if (!employee.attendance.length) return <EmptyState title={t('attendance.noRecords')} description={t('attendance.noRecordsDesc')} />;
    return <div><div className={cx('profileSummary')}>
        <MetricMini label={t('attendance.attendanceRate')} value={`${employee.attendanceRate}%`} tone="success" />
        <MetricMini label={t('attendance.daysRecorded')} value={employee.attendance.length} tone="info" />
        <MetricMini label={t('attendance.lateArrivals')} value={employee.attendance.filter((item) => item.status === 'Late').length} tone="warning" />
    </div><AttendanceTable rows={employee.attendance} /></div>;
}

function AttendanceTable({ rows }) {
    const { t } = useTranslation(['employeeProfile', 'translation']);
    return <div className={cx('dataTableWrap')}><table className={cx('dataTable')}>
        <thead><tr><th>{t('attendance.date')}</th><th>{t('attendance.checkIn')}</th><th>{t('attendance.checkOut')}</th><th>{t('attendance.workingHours')}</th><th>{t('attendance.status')}</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.date}><td>{row.date}</td><td>{row.checkIn}</td><td>{row.checkOut}</td><td>{row.hours}</td><td><StatusBadge status={row.status} /></td></tr>)}</tbody>
    </table></div>;
}

function Documents({ employee, onRemove, onAdd }) {
    const { t } = useTranslation(['employeeProfile', 'translation']);
    return (
        <div>
            <div className={cx('documentsHeader')}>
                <p className={cx('formHint')}>{t('documents.count', { count: employee.documents.length })}</p>
                <button type="button" className={cx('btnSecondary')} onClick={onAdd}><i className="fas fa-cloud-arrow-up" aria-hidden="true" />{t('documents.upload')}</button>
            </div>
            {employee.documents.length ? (
                <div className={cx('documentList')}>
                    {employee.documents.map((document) => (
                        <div className={cx('documentRow')} key={document.id}>
                            <i className="fas fa-file-pdf" aria-hidden="true" />
                            <div className={cx('documentText')}>
                                <strong>{document.name}</strong>
                                <span>{document.type} · {document.size} · Updated {document.updated}{document.expires ? ` · Expires ${document.expires}` : ''}</span>
                            </div>
                            <div className={cx('tableActions')}>
                                <button type="button" className={cx('btnGhost')} aria-label={t('documents.preview', { name: document.name })}><i className="fas fa-eye" aria-hidden="true" />{t('documents.preview')}</button>
                                <button type="button" className={cx('tableAction', 'dangerAction')} title={t('documents.remove')} aria-label={t('documents.removeNamed', { name: document.name })} onClick={() => onRemove?.(document)}><i className="fas fa-trash" aria-hidden="true" /></button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <EmptyState title={t('documents.noDocuments')} description={t('documents.noDocumentsDesc')} icon="fas fa-file" action={<button type="button" className={cx('btnPrimary')} onClick={onAdd}>{t('documents.upload')}</button>} />
            )}
        </div>
    );
}

function Leave({ employee }) {
    const { t } = useTranslation(['employeeProfile', 'translation']);
    const balance = employee.balance;
    return (
        <div className={cx('leaveBalance')}>
            {balance ? (
                <div className={cx('profileSummary')}>
                    <MetricMini label={t('leave.annualRemaining')} value={`${Math.max(0, balance.annual.total - balance.annual.used - balance.annual.pending)} days`} tone="success" />
                    <MetricMini label={t('leave.annualUsed')} value={`${balance.annual.used} / ${balance.annual.total}`} tone="info" />
                    <MetricMini label={t('leave.pending')} value={`${balance.annual.pending} days`} tone="warning" />
                    <MetricMini label={t('leave.sickUsed')} value={`${balance.sick.used} / ${balance.sick.total}`} tone="primary" />
                </div>
            ) : (
                <EmptyState title={t('leave.noBalance')} description={t('leave.noBalanceDesc')} icon="fas fa-scale-balanced" />
            )}
            {employee.leave.length ? (
                <div className={cx('dataTableWrap')}>
                    <table className={cx('dataTable')}>
                        <thead><tr><th>{t('leave.type')}</th><th>{t('leave.period')}</th><th>{t('leave.days')}</th><th>{t('leave.status')}</th><th>{t('leave.approver')}</th></tr></thead>
                        <tbody>
                            {employee.leave.map((item) => (
                                <tr key={item.id}>
                                    <td><strong>{item.type}</strong><span className={cx('formHint', 'blockHint')}>{item.reason || 'No reason given'}</span></td>
                                    <td>{item.start} &rarr; {item.end}</td>
                                    <td>{item.days}</td>
                                    <td><StatusBadge status={item.status} /></td>
                                    <td>{item.approver}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <EmptyState title={t('leave.noRequests')} description={t('leave.noRequestsDesc')} icon="fas fa-plane" />
            )}
        </div>
    );
}

function Activity({ employee }) {
    const { t } = useTranslation(['employeeProfile', 'translation']);
    return employee.activity.length ? <ul className={cx('activityList')}>{employee.activity.map((item) => <li className={cx('activityItem')} key={`${item.type}-${item.date}`}><span className={cx('activityIcon')}><i className={item.icon} aria-hidden="true" /></span><div className={cx('activityContent')}><strong>{item.type}</strong><p>{item.detail}</p><time>{item.date}</time></div></li>)}</ul> : <EmptyState title={t('activity.noActivity')} description={t('activity.noActivityDesc')} icon="fas fa-clock-rotate-left" />;
}

function MetricMini({ label, value, tone = 'primary' }) {
    return <div className={cx('metricMini', `mini-${tone}`)}><span>{label}</span><strong>{value}</strong></div>;
}