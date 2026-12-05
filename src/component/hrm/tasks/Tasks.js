import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader, PaginationBar, SearchField, StatusBadge } from '../common/ui';
import PermissionGate from '../common/PermissionGate';
import { allowedTransitions, notifyWorkflowError } from '../common/workflow';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);
const emptyForm = { title: '', description: '', employeeId: '', priority: 1, dueDate: '' };

const STATUS_VALUES = ['Pending', 'In Progress', 'Completed', 'Cancelled'];
const PRIORITY_VALUES = [1, 2, 3];
const statusKey = {
    Pending: 'pending',
    'In Progress': 'inProgress',
    Completed: 'completed',
    Cancelled: 'cancelled',
};
const priorityKey = { 1: 'high', 2: 'medium', 3: 'low', Low: 'low', Medium: 'medium', High: 'high' };

/**
 * Tasks workspace.
 *
 * `/tasks` needs TASK_VIEW to read and TASK_MANAGE to create/update/delete or
 * change status. `/tasks/me` is reachable by any authenticated user — it uses
 * the same screen in "mine" mode and never calls the gated search endpoint.
 */
export default function Tasks() {
    const { t } = useTranslation(['tasks', 'translation']);
    const statusLabel = (status) => t(`statuses.${statusKey[status] || 'pending'}`, { defaultValue: status });
    const priorityLabel = (priority) => t(`priorities.${priorityKey[priority] || 'medium'}`, { defaultValue: priority });
    const { pathname } = useLocation();
    const { state, redirectLogin, hasPermission } = useAuth();
    const mine = pathname === '/tasks/me';
    const canRead = mine || hasPermission(['TASK_VIEW']);
    const canManage = hasPermission(['TASK_MANAGE']);

    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 30 });
    const [filters, setFilters] = useState({ search: '', status: '' });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [busy, setBusy] = useState(false);
    const [employees, setEmployees] = useState([]);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            if (mine) {
                const result = await hrmService.getMyTasks();
                setItems(Array.isArray(result) ? result : result?.items || []);
                setPagination({
                    page: 1,
                    totalPages: 1,
                    total: (Array.isArray(result) ? result : result?.items || []).length,
                    from: 1,
                    to: (Array.isArray(result) ? result : result?.items || []).length,
                    pageSize: 30,
                });
            } else {
                const result = await hrmService.getTasks({ pageNumber: page, pageSize: 30, title: filters.search, status: filters.status });
                setItems(Array.isArray(result) ? result : result?.items || []);
                const p = result?.page || {};
                setPagination({
                    page: Number(p.currentPage) || page,
                    totalPages: Number(p.totalPages) || 1,
                    total: Number(p.totalItems) || 0,
                    from: 1,
                    to: Number(p.totalItems) || 0,
                    pageSize: Number(p.totalItemsPerPage) || 30,
                });
            }
        } catch (loadError) {
            setError(loadError?.message || t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [filters.search, filters.status, mine, page, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        if (!canRead) return;
        load();
    }, [canRead, load, redirectLogin, state.isAuthenticated]);

    useEffect(() => {
        if (!state.isAuthenticated || !canManage || mine) return;
        hrmService
            .getEmployeeDirectory({ pageSize: 100 })
            .then((directory) => {
                setEmployees(directory?.allItems || directory?.items || []);
            })
            .catch(() => {});
    }, [canManage, mine, state.isAuthenticated]);

    const submit = async (event) => {
        event.preventDefault();
        if (!form.title.trim()) {
            toast.error(t('toasts.titleRequired'));
            return;
        }
        if (!form.employeeId) {
            toast.error(t('toasts.employeeRequired'));
            return;
        }
        setBusy(true);
        try {
            const employeeIdValue = Number(form.employeeId);
            await hrmService.createTask({
                title: form.title.trim(),
                description: form.description.trim(),
                employeeId: Number.isNaN(employeeIdValue) ? form.employeeId : employeeIdValue,
                priority: Number(form.priority),
                dueDate: form.dueDate,
            });
            toast.success(t('toasts.created'));
            setModalOpen(false);
            setForm(emptyForm);
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.saveFailed');
        } finally {
            setBusy(false);
        }
    };

    const updateStatus = async (task, status) => {
        try {
            await hrmService.updateTask(task.id, { status });
            toast.success(t('toasts.updated', { status: statusLabel(status) }));
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.updateError');
        }
    };

    const remove = async (task) => {
        if (!window.confirm(t('confirm.delete', { title: task.title }))) return;
        try {
            await hrmService.deleteTask(task.id);
            toast.success(t('toasts.deleted'));
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.deleteFailed');
        }
    };

    if (!canRead) {
        return (
            <PermissionGate permissions={['TASK_VIEW', 'TASK_MANAGE']}>
                <div />
            </PermissionGate>
        );
    }

    const title = t(mine ? 'title.mine' : 'title.all');

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={title}
                description={t(mine ? 'description.mine' : 'description.all')}
                actions={
                    canManage && !mine ? (
                        <button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}>
                            <i className="fas fa-plus" />
                            {t('actions.new')}
                        </button>
                    ) : null
                }
            />
            <section className={cx('section')}>
                {!mine && (
                    <div className={cx('toolbar')}>
                        <div style={{ alignSelf: 'end' }}>
                            <SearchField                                
                                value={filters.search}
                                onChange={(value) => {
                                    setFilters((c) => ({ ...c, search: value }));
                                    setPage(1);
                                }}
                                placeholder={t('toolbar.searchPlaceholder')}
                            />
                        </div>
                        <label className={cx('selectField')}>
                            <span>{t('toolbar.status')}</span>
                            <LibrarySelect
                                value={filters.status}
                                onChange={(e) => {
                                    setFilters((c) => ({ ...c, status: e.target.value }));
                                    setPage(1);
                                }}
                            >
                                <option value="">{t('toolbar.allStatuses')}</option>
                                {STATUS_VALUES.map((status) => (
                                    <option key={status} value={status}>
                                        {statusLabel(status)}
                                    </option>
                                ))}
                            </LibrarySelect>
                        </label>
                    </div>
                )}
                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title={t('states.errorTitle')} description={error} onRetry={load} />
                ) : items.length === 0 ? (
                    <EmptyState title={t('states.emptyTitle')} description={t('states.emptyDescription')} icon="fas fa-list-check" />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.title')}</th>
                                        <th>{t('columns.assignee')}</th>
                                        <th>{t('columns.dueDate')}</th>
                                        <th>{t('columns.priority')}</th>
                                        <th>{t('columns.status')}</th>
                                        <th>{t('columns.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((task) => (
                                        <tr key={task.id}>
                                            <td>
                                                <strong>{task.title}</strong>
                                                <span className={cx('formHint', 'blockHint')}>{task.description}</span>
                                            </td>
                                            <td>{task.assignee || task.employeeName || '—'}</td>
                                            <td>{task.dueDate || '—'}</td>
                                            <td>{task.priority ? priorityLabel(task.priority) : '—'}</td>
                                            <td>
                                                <StatusBadge status={task.status} />
                                            </td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    {canManage &&
                                                        allowedTransitions('task', task.status).map((status) => (
                                                            <button
                                                                type="button"
                                                                className={cx('btnSecondary')}
                                                                key={status}
                                                                onClick={() => updateStatus(task, status)}
                                                            >
                                                                {statusLabel(status)}
                                                            </button>
                                                        ))}
                                                    {canManage && (
                                                        <button
                                                            type="button"
                                                            className={cx('btnDanger')}
                                                            aria-label={t('tasks.delete', { name: task.title })}
                                                            onClick={() => remove(task)}
                                                        >
                                                            <i className="fas fa-trash" aria-hidden="true" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {!mine && (
                            <PaginationBar
                                page={pagination.page}
                                totalPages={pagination.totalPages}
                                total={pagination.total}
                                from={pagination.from}
                                to={pagination.to}
                                pageSize={pagination.pageSize}
                                onPageChange={setPage}
                                onPageSizeChange={() => setPage(1)}
                            />
                        )}
                    </>
                )}
            </section>

            <Modal open={modalOpen} title={t('modal.title')} onClose={() => setModalOpen(false)}>
                <form onSubmit={submit} className={cx('formGrid')}>
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>{t('form.title')}</span>
                        <input value={form.title} onChange={(e) => setForm((c) => ({ ...c, title: e.target.value }))} />
                    </label>
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>{t('form.description')}</span>
                        <textarea rows={3} value={form.description} onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('form.employee')}</span>
                        <LibrarySelect value={form.employeeId} onChange={(e) => setForm((c) => ({ ...c, employeeId: e.target.value }))}>
                            <option value="">{t('form.selectEmployee')}</option>
                            {console.log(employees)}
                            {employees.map((employee) => (
                                <option key={employee.employeeDbId} value={employee.employeeDbId}>
                                    {employee.name || employee.fullName || employee.employeeName || employee.employeeDbId}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('form.dueDate')}</span>
                        <input type="date" value={form.dueDate} onChange={(e) => setForm((c) => ({ ...c, dueDate: e.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('form.priority')}</span>
                        <LibrarySelect value={form.priority} onChange={(e) => setForm((c) => ({ ...c, priority: e.target.value }))}>
                            {PRIORITY_VALUES.map((priority) => (
                                <option key={priority} value={priority}>
                                    {priorityLabel(priority)}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>
                    <div className={cx('formActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>
                            {t('actions.cancel')}
                        </button>
                        <button type="submit" className={cx('btnPrimary')} disabled={busy}>
                            {busy && <i className="fas fa-spinner fa-spin" />}
                            {t('actions.save')}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
