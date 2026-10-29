import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';

import { hrmService } from '../../../services/hrmService';
import { useAuth } from '../../../untils/AuthContext';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, StatusBadge, Tabs } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);
const tabItems = [
    { id: 'overview', label: 'Overview', icon: 'fas fa-user' },
    { id: 'attendance', label: 'Attendance', icon: 'fas fa-calendar-check' },
    { id: 'leave', label: 'Leave', icon: 'fas fa-plane' },
    { id: 'documents', label: 'Documents', icon: 'fas fa-file' },
    { id: 'activity', label: 'Activity', icon: 'fas fa-clock-rotate-left' },
];

export default function EmployeeProfile() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);
    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [tab, setTab] = useState('overview');
    const [editOpen, setEditOpen] = useState(false);
    const [editForm, setEditForm] = useState({ name: '', position: '', department: '', phone: '' });
    const [editErrors, setEditErrors] = useState({});
    const [documentTarget, setDocumentTarget] = useState(null);
    const [removingDocument, setRemovingDocument] = useState(false);
    const [uploadOpen, setUploadOpen] = useState(false);
    const [uploadForm, setUploadForm] = useState({ name: '', type: 'Contract', size: '1.0 MB', expires: '' });
    const [uploadError, setUploadError] = useState('');
    const [submittingUpload, setSubmittingUpload] = useState(false);

    const loadEmployee = useCallback(async () => {
        const result = await hrmService.getEmployeeById(id);
        setEmployee(result);
        return result;
    }, [id]);

    const submitDocument = async (event) => {
        event.preventDefault();
        if (!uploadForm.name.trim()) {
            setUploadError('Document name is required.');
            return;
        }
        setSubmittingUpload(true);
        try {
            await hrmService.addEmployeeDocument(id, uploadForm);
            toast.success('Document uploaded successfully.');
            setUploadOpen(false);
            setUploadForm({ name: '', type: 'Contract', size: '1.0 MB', expires: '' });
            setUploadError('');
            await loadEmployee();
        } catch (uploadError) {
            setUploadError('Unable to upload this document.');
        } finally {
            setSubmittingUpload(false);
        }
    };

    const confirmRemoveDocument = async () => {
        if (!documentTarget) return;
        setRemovingDocument(true);
        try {
            await hrmService.removeEmployeeDocument(id, documentTarget.id);
            toast.success('Document removed.');
            setDocumentTarget(null);
            await loadEmployee();
        } catch (removeError) {
            toast.error('Unable to remove the document.');
        } finally {
            setRemovingDocument(false);
        }
    };

    const openEdit = () => {
        setEditForm({ name: employee?.name || '', position: employee?.position || '', department: employee?.department || '', phone: employee?.phone || '' });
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
        if (!editForm.name.trim()) errors.name = 'Employee name is required.';
        if (!editForm.position.trim()) errors.position = 'Position is required.';
        if (editForm.phone && !/^[+\d\s().-]{7,}$/.test(editForm.phone)) errors.phone = 'Enter a valid phone number.';
        setEditErrors(errors);
        if (Object.keys(errors).length) return;
        const updated = await hrmService.updateEmployee(id, editForm);
        if (!updated) {
            setEditErrors({ form: 'Employee could not be updated.' });
            return;
        }
        setEmployee((current) => ({ ...current, ...updated }));
        setEditOpen(false);
        toast.success('Employee profile updated.');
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
            setError('Unable to load employee profile. Please try again.');
            setLoading(false);
        });
        return () => { active = false; };
    }, [checkRolePermission, id, navigate, permissions, redirectLogin, state.isAuthenticated]);

    if (loading) return <div className={cx('hrmPage')}><LoadingState rows={7} /></div>;
    if (error) {
        return <div className={cx('hrmPage')}><ErrorState title="Unable to load employee profile" description={error} onRetry={() => loadEmployee()} /></div>;
    }
    if (!employee) {
        return <div className={cx('hrmPage')}><EmptyState title="Employee not found" description="This record may have been removed from the directory." action={<button type="button" className={cx('btnPrimary')} onClick={() => navigate(-1)}>Go back</button>} icon="fas fa-user-slash" /></div>;
    }

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow="People operations" title="Employee profile" description="A complete view of the employee record, job information and activity." actions={<button type="button" className={cx('btnSecondary')} onClick={() => navigate(-1)}><i className="fas fa-arrow-left" aria-hidden="true" />Back to directory</button>} />
            <section className={cx('profileHero')}>
                <span className={cx('avatar', 'avatarLarge')}>{employee.initials}</span>
                <div className={cx('profileHeroText')}><h1>{employee.name}</h1><p>{employee.position} · {employee.department}</p><div className={cx('profileMeta')}><StatusBadge status={employee.status} /><span className={cx('statusBadge', 'status-neutral')}>{employee.employmentType}</span><span className={cx('statusBadge', 'status-neutral')}>{employee.id}</span></div></div>
                <div className={cx('profileActions')}><button type="button" className={cx('btnPrimary')} onClick={openEdit}><i className="fas fa-pen" aria-hidden="true" />Edit profile</button><button type="button" className={cx('btnSecondary')} onClick={() => navigate('/checks')}><i className="fas fa-calendar-check" aria-hidden="true" />View attendance</button></div>
            </section>
            <section className={cx('section')}>
                <Tabs items={tabItems} activeTab={tab} onChange={setTab} label="Employee profile sections" />
                <div className={cx('profileTabContent')}>
                    {tab === 'overview' && <Overview employee={employee} />}
                    {tab === 'attendance' && <Attendance employee={employee} />}
                    {tab === 'leave' && <Leave employee={employee} />}
                    {tab === 'documents' && <Documents employee={employee} onRemove={setDocumentTarget} onAdd={() => setUploadOpen(true)} />}
                    {tab === 'activity' && <Activity employee={employee} />}
                </div>
            </section>
            <Modal open={editOpen} title="Edit employee profile" description="Update the employee information available in this frontend workspace." onClose={() => setEditOpen(false)} footer={<><button type="button" className={cx('btnSecondary')} onClick={() => setEditOpen(false)}>Cancel</button><button type="submit" form="edit-employee-form" className={cx('btnPrimary')}>Save changes</button></>}>
                <form id="edit-employee-form" className={cx('formGrid')} onSubmit={submitEdit} noValidate>
                    <label className={cx('formField')}><span>Employee name *</span><input name="name" value={editForm.name} onChange={updateEditField} />{editErrors.name && <small className={cx('formError')}>{editErrors.name}</small>}</label>
                    <label className={cx('formField')}><span>Position *</span><input name="position" value={editForm.position} onChange={updateEditField} />{editErrors.position && <small className={cx('formError')}>{editErrors.position}</small>}</label>
                    <label className={cx('formField')}><span>Department</span><select name="department" value={editForm.department} onChange={updateEditField}><option>Engineering</option><option>Product & Design</option><option>People & Culture</option><option>Finance</option><option>Executive</option></select></label>
                    <label className={cx('formField')}><span>Phone</span><input name="phone" value={editForm.phone} onChange={updateEditField} />{editErrors.phone && <small className={cx('formError')}>{editErrors.phone}</small>}</label>
                    {editErrors.form && <p className={cx('formError', 'formFieldFull')}>{editErrors.form}</p>}
                </form>
            </Modal>
            <Modal
                open={uploadOpen}
                title="Upload document"
                description="Attach a document to this employee profile."
                onClose={() => setUploadOpen(false)}
                footer={(
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setUploadOpen(false)} disabled={submittingUpload}>Cancel</button>
                        <button type="submit" form="upload-document-form" className={cx('btnPrimary')} disabled={submittingUpload}>
                            {submittingUpload && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}Upload
                        </button>
                    </>
                )}
            >
                <form id="upload-document-form" className={cx('formGrid')} onSubmit={submitDocument} noValidate>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>File name *</span>
                        <input name="name" value={uploadForm.name} onChange={(event) => { setUploadForm((current) => ({ ...current, name: event.target.value })); setUploadError(''); }} placeholder="e.g. Employment Contract.pdf" />
                        {uploadError && <small className={cx('formError')}>{uploadError}</small>}
                    </div>
                    <label className={cx('formField')}>
                        <span>Type</span>
                        <select name="type" value={uploadForm.type} onChange={(event) => setUploadForm((current) => ({ ...current, type: event.target.value }))}>
                            <option>Contract</option>
                            <option>Identity</option>
                            <option>Certificate</option>
                            <option>Other</option>
                        </select>
                    </label>
                    <div className={cx('formField')}>
                        <span>Size</span>
                        <input name="size" value={uploadForm.size} onChange={(event) => setUploadForm((current) => ({ ...current, size: event.target.value }))} />
                    </div>
                    <div className={cx('formField', 'formFieldFull')}>
                        <span>Expires (optional)</span>
                        <input type="date" name="expires" value={uploadForm.expires} onChange={(event) => setUploadForm((current) => ({ ...current, expires: event.target.value }))} />
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(documentTarget)}
                title="Remove document"
                message={`${documentTarget?.name || 'This document'} will be permanently removed from the employee profile. This action cannot be undone.`}
                confirmLabel="Remove document"
                loading={removingDocument}
                onConfirm={confirmRemoveDocument}
                onClose={() => setDocumentTarget(null)}
            />
        </div>
    );
}


function Overview({ employee }) {
    return <div className={cx('overviewGrid')}>
        <InfoSection title="Personal information" items={[['Employee ID', employee.id], ['Full name', employee.name], ['Location', employee.location], ['Employment type', employee.employmentType]]} />
        <InfoSection title="Job information" items={[['Position', employee.position], ['Department', employee.department], ['Manager', employee.manager], ['Joining date', employee.joinedDate]]} />
        <InfoSection title="Contact information" items={[['Email', employee.email], ['Phone', employee.phone], ['Attendance rate', `${employee.attendanceRate}%`], ['Leave balance', `${employee.leaveBalance} days`]]} />
        <InfoSection title="Organization" items={[['Team goals', employee.goals], ['Employment status', employee.status], ['Work location', employee.location], ['Profile access', 'HR & manager']]} />
    </div>;
}

function InfoSection({ title, items }) {
    return <section><h2 className={cx('infoSectionTitle')}>{title}</h2><dl className={cx('infoGrid')}>{items.map(([label, value]) => <div className={cx('infoItem')} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>;
}

function Attendance({ employee }) {
    if (!employee.attendance.length) return <EmptyState title="No attendance records" description="Attendance history will appear here when it is available." />;
    return <div><div className={cx('profileSummary')}><MetricMini label="Attendance rate" value={`${employee.attendanceRate}%`} tone="success" /><MetricMini label="Days recorded" value={employee.attendance.length} tone="info" /><MetricMini label="Late arrivals" value={employee.attendance.filter((item) => item.status === 'Late').length} tone="warning" /></div><AttendanceTable rows={employee.attendance} /></div>;
}

function AttendanceTable({ rows }) {
    return <div className={cx('dataTableWrap')}><table className={cx('dataTable')}><thead><tr><th>Date</th><th>Check in</th><th>Check out</th><th>Working hours</th><th>Status</th></tr></thead><tbody>{rows.map((row) => <tr key={row.date}><td>{row.date}</td><td>{row.checkIn}</td><td>{row.checkOut}</td><td>{row.hours}</td><td><StatusBadge status={row.status} /></td></tr>)}</tbody></table></div>;
}

function Documents({ employee, onRemove, onAdd }) {
    return (
        <div>
            <div className={cx('documentsHeader')}>
                <p className={cx('formHint')}>{employee.documents.length} document{employee.documents.length === 1 ? '' : 's'} on file.</p>
                <button type="button" className={cx('btnSecondary')} onClick={onAdd}><i className="fas fa-cloud-arrow-up" aria-hidden="true" />Upload document</button>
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
                                <button type="button" className={cx('btnGhost')} aria-label={`Preview ${document.name}`}><i className="fas fa-eye" aria-hidden="true" />Preview</button>
                                <button type="button" className={cx('tableAction', 'dangerAction')} title="Remove document" aria-label={`Remove ${document.name}`} onClick={() => onRemove?.(document)}><i className="fas fa-trash" aria-hidden="true" /></button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <EmptyState title="No documents" description="Upload a contract, identity document or certificate to start building this profile." icon="fas fa-file" action={<button type="button" className={cx('btnPrimary')} onClick={onAdd}>Upload document</button>} />
            )}
        </div>
    );
}

function Leave({ employee }) {
    const balance = employee.balance;
    return (
        <div className={cx('leaveBalance')}>
            {balance ? (
                <div className={cx('profileSummary')}>
                    <MetricMini label="Annual remaining" value={`${Math.max(0, balance.annual.total - balance.annual.used - balance.annual.pending)} days`} tone="success" />
                    <MetricMini label="Annual used" value={`${balance.annual.used} / ${balance.annual.total}`} tone="info" />
                    <MetricMini label="Pending" value={`${balance.annual.pending} days`} tone="warning" />
                    <MetricMini label="Sick used" value={`${balance.sick.used} / ${balance.sick.total}`} tone="primary" />
                </div>
            ) : (
                <EmptyState title="No leave balance" description="Leave balances will appear here once they are assigned." icon="fas fa-scale-balanced" />
            )}
            {employee.leave.length ? (
                <div className={cx('dataTableWrap')}>
                    <table className={cx('dataTable')}>
                        <thead><tr><th>Type</th><th>Period</th><th>Days</th><th>Status</th><th>Approver</th></tr></thead>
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
                <EmptyState title="No leave requests" description="This employee has not submitted any leave requests yet." icon="fas fa-plane" />
            )}
        </div>
    );
}

function Activity({ employee }) {
    return employee.activity.length ? <ul className={cx('activityList')}>{employee.activity.map((item) => <li className={cx('activityItem')} key={`${item.type}-${item.date}`}><span className={cx('activityIcon')}><i className={item.icon} aria-hidden="true" /></span><div className={cx('activityContent')}><strong>{item.type}</strong><p>{item.detail}</p><time>{item.date}</time></div></li>)}</ul> : <EmptyState title="No activity yet" description="Profile changes will appear here." icon="fas fa-clock-rotate-left" />;
}

function MetricMini({ label, value, tone = 'primary' }) {
    return <div className={cx('metricMini', `mini-${tone}`)}><span>{label}</span><strong>{value}</strong></div>;
}

