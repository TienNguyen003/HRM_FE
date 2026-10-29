import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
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
});


export default function EmployeeDirectory() {
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const navigate = useNavigate();
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);

    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 10 });
    const [summary, setSummary] = useState({});
    const [options, setOptions] = useState({ departments: [], positions: [], locations: [], employmentTypes: [], statuses: [] });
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
            const [directory, filterOptions, allEmployees] = await Promise.all([
                hrmService.getEmployeeDirectory({ ...filters, sort, sortDirection, page, pageSize }),
                hrmService.getFilterOptions(),
                hrmService.getEmployeeDirectory({ pageSize: 500 }),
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
                departments: filterOptions.departments,
                positions: filterOptions.positions,
                locations: filterOptions.locations,
                employmentTypes: filterOptions.employmentTypes,
                statuses: filterOptions.employeeStatuses,
            });
            setSummary(allEmployees.summary || {});
        } catch (loadError) {
            setError('Unable to load the employee directory. Please try again.');
        } finally {
            setLoading(false);
        }
    }, [filters, page, pageSize, sort, sortDirection]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);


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
        setForm(EMPTY_EMPLOYEE_FORM);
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
        if (!form.firstName.trim()) next.firstName = 'First name is required.';
        if (!form.lastName.trim()) next.lastName = 'Last name is required.';
        if (!form.position.trim()) next.position = 'Position is required.';
        if (!form.email.trim()) next.email = 'Email is required.';
        else if (!emailPattern.test(form.email)) next.email = 'Enter a valid email address.';
        if (form.phone.trim() && !phonePattern.test(form.phone)) next.phone = 'Enter a valid phone number.';
        if (form.employeeId.trim() && !employeeIdPattern.test(form.employeeId)) next.employeeId = 'Use the format EMP-00000.';
        if (form.emergencyPhone.trim() && !phonePattern.test(form.emergencyPhone)) next.emergencyPhone = 'Enter a valid phone number.';
        setFormErrors(next);
        return Object.keys(next).length === 0;
    };


    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!validate()) return;
        setSubmitting(true);
        try {
            if (editing) {
                await hrmService.updateEmployee(editing.id, form);
                toast.success('Employee updated successfully.');
            } else {
                await hrmService.createEmployee(form);
                toast.success('Employee created successfully.');
            }
            setModalOpen(false);
            setEditing(null);
            await load();
        } catch (submitError) {
            toast.error('Unable to save this employee. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            await hrmService.deleteEmployee(confirmTarget.id);
            toast.success('Employee removed from the directory.');
            setConfirmTarget(null);
            setModalOpen(false);
            await load();
        } catch (deleteError) {
            toast.error('Unable to remove this employee.');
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
                eyebrow="People operations"
                title="Employee directory"
                description="A single, searchable view of every employee record with department, status and contact details."
                actions={<button type="button" className={cx('btnSecondary')} onClick={handleExport}><i className="fas fa-file-excel" aria-hidden="true" />Export Excel</button>}
            />

            {loading ? (
                <section className={cx('section')}>
                    <LoadingState rows={8} />
                </section>
            ) : error ? (
                <section className={cx('section')}>
                    <ErrorState title="Unable to load employees" description={error} onRetry={load} />
                </section>
            ) : (
                <>
                    <div className={cx('metricGrid', 'metricGridCompact')}>
                        <MetricCard label="Total employees" value={summary.total ?? '-'} detail="All records" icon="fas fa-users" />
                        <MetricCard label="Active" value={summary.active ?? '-'} detail="Currently active" icon="fas fa-user-check" tone="success" />
                        <MetricCard label="On leave" value={summary.onLeave ?? '-'} detail="Currently away" icon="fas fa-plane-departure" tone="warning" />
                        <MetricCard label="Inactive" value={summary.inactive ?? '-'} detail="No longer active" icon="fas fa-user-slash" tone="danger" />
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
                            <ColumnToggle columns={tableColumns} visible={visibleColumns} onToggle={toggleColumn} onReset={resetColumns} />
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
                submitting={submitting}
                onChange={handleFormChange}
                onClose={closeModal}
                onSubmit={handleSubmit}
                onDelete={setConfirmTarget}
            />

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title="Remove employee"
                description={
                    confirmTarget
                        ? `This will permanently remove ${confirmTarget.name} from the directory. This action cannot be undone.`
                        : ''
                }
                confirmLabel="Remove employee"
                tone="danger"
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </div>
    );
}

