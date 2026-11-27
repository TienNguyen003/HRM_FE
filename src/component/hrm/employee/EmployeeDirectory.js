import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { hrmService, isFormulaNotExistedError } from '../../../services/hrmService';
import { ColumnToggle, ConfirmDialog, ErrorState, LoadingState, MetricCard, PageHeader, PaginationBar } from '../common/ui';
import EmployeeFilters from './EmployeeFilters';
import EmployeeForm, { EMPTY_EMPLOYEE_FORM } from './EmployeeForm';
import EmployeeTable from './EmployeeTable';
import styles from '../hrm-pages.module.scss';
import { exportExcel } from '../../layout/excel/excel';

const cx = classNames.bind(styles);

/**
 * Employee directory page.
 *
 * REFACTOR: this file previously held the table, the modal, the form, the
 * filter panel, the column preferences and all CRUD logic in 524 lines.
 * Those concerns now live in `EmployeeFilters`, `EmployeeTable` and
 * `EmployeeForm`; this component only orchestrates data loading and state.
 * Business logic and the service calls are unchanged.
 */
const defaultFilters = { search: '', department: '', status: '', position: '', employmentType: '', location: '' };

const emailPattern = /^\S+@\S+\.\S+$/;
const phonePattern = /^[+\d\s().-]{7,}$/;
const employeeIdPattern = /^EMP-\d{5}$/i;

const COLUMN_STORAGE_KEY = 'hrm.employeeColumns';
const tableColumns = [
    { id: 'employee', label: 'Employee', locked: true },
    { id: 'position', label: 'Position' },
    { id: 'department', label: 'Department' },
    { id: 'contact', label: 'Contact' },
    { id: 'status', label: 'Status' },
    { id: 'joined', label: 'Joined date' },
];

/** Column preferences are stored per browser so the layout survives reloads. */
const readColumnPreference = () => {
    try {
        const saved = JSON.parse(window.localStorage.getItem(COLUMN_STORAGE_KEY) || 'null');
        if (!Array.isArray(saved)) return tableColumns.map((column) => column.id);
        const valid = saved.filter((id) => tableColumns.some((column) => column.id === id));
        return Array.from(new Set(['employee', ...valid]));
    } catch {
        return tableColumns.map((column) => column.id);
    }
};

const toFormValue = (employee) => ({
    employeeId: employee.id,
    firstName: employee.name.split(' ').slice(-1)[0] || '',
    lastName: employee.name.split(' ').slice(0, -1).join(' ') || employee.name,
    email: employee.email,
    phone: employee.phone,
    dateOfBirth: '',
    department: employee.department,
    position: employee.position,
    manager: employee.manager || 'Not assigned',
    employmentType: employee.employmentType,
    location: employee.location,
    joiningDate: employee.joinedDateIso || '',
    address: employee.address || '',
    emergencyName: employee.emergencyContact?.name || '',
    emergencyRelation: employee.emergencyContact?.relation || 'Family',
    emergencyPhone: employee.emergencyContact?.phone || '',
    formulaId: employee.formulaId ?? '',
});

/** Form selects keep string values; the API expects a number or null. */
const toFormulaId = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};

export default function EmployeeDirectory() {
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const { t } = useTranslation(['employeeDirectory', 'translation']);
    const navigate = useNavigate();
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);

    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [summary, setSummary] = useState({});
    const [options, setOptions] = useState({ departments: [], positions: [], locations: [], employmentTypes: [], statuses: [] });
    const [formulaOptions, setFormulaOptions] = useState([]);
    const [filters, setFilters] = useState(defaultFilters);
    const [sort, setSort] = useState('name');
    const [sortDirection, setSortDirection] = useState('asc');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [showFilters, setShowFilters] = useState(false);
    const [visibleColumns, setVisibleColumns] = useState(readColumnPreference);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_EMPLOYEE_FORM);
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [editing, setEditing] = useState(null);
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const canCreate = Boolean(state.user && checkRolePermission(permissions, ['USER_ADD']));
    const canEdit = canCreate;
    const canDelete = canCreate;

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [directory, filterOptions, summaryData] = await Promise.all([
                hrmService.getEmployeeDirectory({ ...filters, sort, sortDirection, page, pageSize }),
                hrmService.getFilterOptions(),
                hrmService.getEmployeeSummary(),
            ]);
            setItems(directory.items);
            setPagination({
                page: directory.page,
                totalPages: directory.totalPages,
                total: directory.total,
                from: directory.from,
                to: directory.to,
                pageSize: directory.pageSize,
            });
            setOptions({
                departments: filterOptions.departments || directory.departments || [],
                positions: filterOptions.positions || directory.positions || [],
                locations: filterOptions.locations || directory.locations || [],
                employmentTypes: filterOptions.employmentTypes || directory.employmentTypes || [],
                statuses: filterOptions.employeeStatuses || [],
            });
            setSummary(summaryData || {});
        } catch (loadError) {
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [filters, page, pageSize, sort, sortDirection, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    // Formula catalogue is independent of the employee filters, so fetch it once.
    useEffect(() => {
        if (!state.isAuthenticated) return undefined;
        let active = true;
        hrmService.getSalaryFormulaOptions().then((list) => {
            if (active) setFormulaOptions(list || []);
        }).catch(() => {
            // The dropdown stays usable with just the current assignment.
        });
        return () => { active = false; };
    }, [state.isAuthenticated]);


    /* ------------------------------------------------------------ actions -- */

    const setFilter = (name, value) => {
        setFilters((current) => ({ ...current, [name]: value }));
        setPage(1);
    };

    const resetFilters = () => {
        setFilters(defaultFilters);
        setPage(1);
    };

    const handleExport = () => {
        const exportData = items.map((employee) => ({
            ID: employee.id,
            Name: employee.name,
            Position: employee.position,
            Department: employee.department,
            Email: employee.email,
            Phone: employee.phone,
            Status: employee.status,
            'Joined date': employee.joinedDate,
            Location: employee.location,
            'Employment type': employee.employmentType,
        }));
        exportExcel(exportData, 'Employees', 'employee-directory');
    };

    const handleSort = (field) => {
        if (sort === field) {
            setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'));
        } else {
            setSort(field);
            setSortDirection('asc');
        }
    };

    const toggleColumn = (id) => {
        setVisibleColumns((current) => {
            // `employee` is locked on, so it can never be switched off.
            if (id === 'employee') return current;
            const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
            window.localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(next));
            return next;
        });
    };

    const resetColumns = () => {
        const all = tableColumns.map((column) => column.id);
        setVisibleColumns(all);
        window.localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(all));
    };

    const openCreate = () => {
        setEditing(null);
        setForm({
            ...EMPTY_EMPLOYEE_FORM,
            department: options.departments?.[0] || EMPTY_EMPLOYEE_FORM.department,
            location: options.locations?.[0] || '',
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const openEdit = (employee) => {
        setEditing(employee);
        setForm(toFormValue(employee));
        setFormErrors({});
        setModalOpen(true);
    };

    const handleFormChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
        setFormErrors((current) => ({ ...current, [name]: undefined }));
    };

    const closeModal = () => {
        if (submitting) return;
        setModalOpen(false);
        setEditing(null);
        setFormErrors({});
    };

    const validate = () => {
        const next = {};
        if (!form.firstName.trim()) next.firstName = t('validation.firstNameRequired');
        if (!form.lastName.trim()) next.lastName = t('validation.lastNameRequired');
        if (!form.position.trim()) next.position = t('validation.positionRequired');
        if (!form.email.trim()) next.email = t('validation.emailRequired');
        else if (!emailPattern.test(form.email)) next.email = t('validation.emailInvalid');
        if (form.phone.trim() && !phonePattern.test(form.phone)) next.phone = t('validation.phoneInvalid');
        if (form.employeeId.trim() && !employeeIdPattern.test(form.employeeId)) next.employeeId = t('validation.employeeIdInvalid');
        if (form.emergencyPhone.trim() && !phonePattern.test(form.emergencyPhone)) next.emergencyPhone = t('validation.phoneInvalid');
        setFormErrors(next);
        return Object.keys(next).length === 0;
    };


    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!validate()) return;
        const payload = { ...form };
        const nextFormulaId = toFormulaId(form.formulaId);
        if (nextFormulaId !== undefined) {
            if (editing) {
                // Only send formulaId when it actually changed: omitting it tells
                // the backend to keep the current assignment, null removes it.
                const previousFormulaId = editing.formulaId ?? null;
                if (nextFormulaId !== previousFormulaId) payload.formulaId = nextFormulaId;
                else delete payload.formulaId;
            } else if (nextFormulaId !== null) {
                payload.formulaId = nextFormulaId;
            }
        }
        if (nextFormulaId === undefined) delete payload.formulaId;

        setSubmitting(true);
        try {
            if (editing) {
                await hrmService.updateEmployee(editing.id, payload);
                toast.success(t('toast.updated'));
            } else {
                await hrmService.createEmployee(payload);
                toast.success(t('toast.created'));
            }
            setModalOpen(false);
            setEditing(null);
            await load();
        } catch (submitError) {
            if (isFormulaNotExistedError(submitError)) toast.error(t('toast.formulaNotExisted'));
            else toast.error(t('toast.saveFailed'));
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            await hrmService.deleteEmployee(confirmTarget.id);
            toast.success(t('toast.removed'));
            setConfirmTarget(null);
            setModalOpen(false);
            await load();
        } catch (deleteError) {
            toast.error(t('toast.removeFailed'));
        } finally {
            setDeleting(false);
        }
    };

    const openProfile = (employee) => navigate(routes.employeeProfile.replace(':id', employee.id));
    const activeFilterCount = Object.values(filters).filter(Boolean).length;

    /* -------------------------------------------------------------- render -- */

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('header.eyebrow')}
                title={t('header.title')}
                description={t('header.description')}
                actions={
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={handleExport}>
                            <i className="fas fa-file-excel" aria-hidden="true" />{t('actions.exportExcel')}
                        </button>
                    </>
                }
            />

            {loading ? (
                <section className={cx('section')}>
                    <LoadingState rows={8} />
                </section>
            ) : error ? (
                <section className={cx('section')}>
                    <ErrorState title={t('states.loadErrorTitle')} description={error} onRetry={load} />
                </section>
            ) : (
                <>
                    <div className={cx('metricGrid', 'metricGridCompact')}>
                        <MetricCard label={t('metrics.totalEmployees')} value={summary.total ?? '-'} detail={t('metrics.totalDetail')} icon="fas fa-users" />
                        <MetricCard label={t('metrics.active')} value={summary.active ?? '-'} detail={t('metrics.activeDetail')} icon="fas fa-user-check" tone="success" />
                        <MetricCard label={t('metrics.onLeave')} value={summary.onLeave ?? '-'} detail={t('metrics.onLeaveDetail')} icon="fas fa-plane-departure" tone="warning" />
                        <MetricCard label={t('metrics.inactive')} value={summary.inactive ?? '-'} detail={t('metrics.inactiveDetail')} icon="fas fa-user-slash" tone="danger" />
                    </div>

                    <section className={cx('section')}>
                        <EmployeeFilters
                            filters={filters}
                            onFilterChange={setFilter}
                            onReset={resetFilters}
                            activeCount={activeFilterCount}
                            showAdvanced={showFilters}
                            onToggleAdvanced={() => setShowFilters((value) => !value)}
                            options={options}
                            canCreate={canCreate}
                            onCreate={openCreate}
                        >
                            <ColumnToggle columns={tableColumns.map((column) => ({ ...column, label: t(`columns.${column.id}`) }))} visible={visibleColumns} onToggle={toggleColumn} onReset={resetColumns} />
                        </EmployeeFilters>

                        <EmployeeTable
                            items={items}
                            visibleColumns={visibleColumns}
                            sort={sort}
                            sortDirection={sortDirection}
                            onSort={handleSort}
                            onView={openProfile}
                            onEdit={openEdit}
                            onDelete={setConfirmTarget}
                            canEdit={canEdit}
                            canDelete={canDelete}
                        />

                        <PaginationBar
                            page={pagination.page}
                            totalPages={pagination.totalPages}
                            total={pagination.total}
                            from={pagination.from}
                            to={pagination.to}
                            pageSize={pagination.pageSize}
                            onPageChange={setPage}
                            onPageSizeChange={(value) => {
                                setPageSize(value);
                                setPage(1);
                            }}
                        />
                    </section>
                </>
            )}


            <EmployeeForm
                open={modalOpen}
                editing={editing}
                form={form}
                errors={formErrors}
                options={options}
                formulaOptions={formulaOptions}
                submitting={submitting}
                onChange={handleFormChange}
                onClose={closeModal}
                onSubmit={handleSubmit}
                onDelete={setConfirmTarget}
            />

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={t('confirm.title')}
                message={
                    confirmTarget
                        ? t('confirm.message', { name: confirmTarget.name })
                        : ''
                }
                confirmLabel={t('confirm.confirmLabel')}
                tone="danger"
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </div>
    );
}