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
const emptyForm = { title: '', description: '', assignee: '', dueDate: '', priority: 'Medium' };

/**
 * Tasks workspace.
 *
 * `/tasks` needs TASK_VIEW to read and TASK_MANAGE to create/update/delete or
 * change status. `/tasks/me` is reachable by any authenticated user — it uses
 * the same screen in "mine" mode and never calls the gated search endpoint.
 */
export default function Tasks() {
    const { t } = useTranslation(['translation']);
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

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            if (mine) {
                const result = await hrmService.getMyTasks();
                setItems(Array.isArray(result) ? result : result?.items || []);
                setPagination({ page: 1, totalPages: 1, total: (Array.isArray(result) ? result : result?.items || []).length, from: 1, to: (Array.isArray(result) ? result : result?.items || []).length, pageSize: 30 });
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
            setError(loadError?.message || 'Không thể tải danh sách nhiệm vụ.');
        } finally {
            setLoading(false);
        }
    }, [filters.search, filters.status, mine, page]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        if (!canRead) return;
        load();
    }, [canRead, load, redirectLogin, state.isAuthenticated]);

    const submit = async (event) => {
        event.preventDefault();
        if (!form.title.trim()) {
            toast.error('Tiêu đề không được để trống.');
            return;
        }
        setBusy(true);
        try {
            await hrmService.createTask(form);
            toast.success('Đã tạo nhiệm vụ.');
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
            toast.success(`Nhiệm vụ: ${status}`);
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.updateError');
        }
    };

    const remove = async (task) => {
        if (!window.confirm(`Xóa nhiệm vụ "${task.title}"?`)) return;
        try {
            await hrmService.deleteTask(task.id);
            toast.success('Đã xóa nhiệm vụ.');
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.deleteFailed');
        }
    };

    if (!canRead) {
        return <PermissionGate permissions={['TASK_VIEW', 'TASK_MANAGE']}><div /></PermissionGate>;
    }

    const title = mine ? 'Nhiệm vụ của tôi' : 'Quản lý nhiệm vụ';

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow="Tasks"
                title={title}
                description={mine ? 'Các nhiệm vụ được gán cho bạn.' : 'Theo dõi và quản lý nhiệm vụ của tổ chức.'}
                actions={canManage && !mine ? (
                    <button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-plus" />{t('actions.new', { defaultValue: 'Thêm' })}</button>
                ) : null}
            />
            <section className={cx('section')}>
                {!mine && (
                    <div className={cx('toolbar')}>
                        <SearchField value={filters.search} onChange={(value) => { setFilters((c) => ({ ...c, search: value })); setPage(1); }} placeholder="Tìm nhiệm vụ" />
                        <label className={cx('selectField')}>
                            <span>Trạng thái</span>
                            <LibrarySelect value={filters.status} onChange={(e) => { setFilters((c) => ({ ...c, status: e.target.value })); setPage(1); }}>
                                <option value="">Tất cả</option>
                                {['Pending', 'In Progress', 'Completed', 'Cancelled'].map((status) => <option key={status} value={status}>{status}</option>)}
                            </LibrarySelect>
                        </label>
                    </div>
                )}
                {loading ? <LoadingState rows={6} /> : error ? (
                    <ErrorState title="Không thể tải" description={error} onRetry={load} />
                ) : items.length === 0 ? (
                    <EmptyState title="Không có nhiệm vụ" description="Không có nhiệm vụ nào phù hợp." icon="fas fa-list-check" />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>Tiêu đề</th><th>Người thực hiện</th><th>Hạn</th><th>Ưu tiên</th><th>Trạng thái</th><th>Hành động</th></tr></thead>
                                <tbody>
                                    {items.map((task) => (
                                        <tr key={task.id}>
                                            <td><strong>{task.title}</strong><span className={cx('formHint', 'blockHint')}>{task.description}</span></td>
                                            <td>{task.assignee || task.employeeName || '—'}</td>
                                            <td>{task.dueDate || '—'}</td>
                                            <td>{task.priority || '—'}</td>
                                            <td><StatusBadge status={task.status} /></td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    {canManage && allowedTransitions('task', task.status).map((status) => (
                                                        <button type="button" className={cx('btnSecondary')} key={status} onClick={() => updateStatus(task, status)}>{status}</button>
                                                    ))}
                                                    {canManage && <button type="button" className={cx('btnDanger')} onClick={() => remove(task)}><i className="fas fa-trash" /></button>}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {!mine && <PaginationBar page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} from={pagination.from} to={pagination.to} pageSize={pagination.pageSize} onPageChange={setPage} onPageSizeChange={() => setPage(1)} />}
                    </>
                )}
            </section>

            <Modal open={modalOpen} title="Thêm nhiệm vụ" onClose={() => setModalOpen(false)}>
                <form onSubmit={submit} className={cx('formGrid')}>
                    <label className={cx('formField', 'formFieldFull')}><span>Tiêu đề</span><input value={form.title} onChange={(e) => setForm((c) => ({ ...c, title: e.target.value }))} /></label>
                    <label className={cx('formField', 'formFieldFull')}><span>Mô tả</span><textarea rows={3} value={form.description} onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>Người thực hiện</span><input value={form.assignee} onChange={(e) => setForm((c) => ({ ...c, assignee: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>Hạn</span><input type="date" value={form.dueDate} onChange={(e) => setForm((c) => ({ ...c, dueDate: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>Ưu tiên</span><LibrarySelect value={form.priority} onChange={(e) => setForm((c) => ({ ...c, priority: e.target.value }))}><option>Low</option><option>Medium</option><option>High</option></LibrarySelect></label>
                    <div className={cx('formActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>Hủy</button>
                        <button type="submit" className={cx('btnPrimary')} disabled={busy}>{busy && <i className="fas fa-spinner fa-spin" />}Lưu</button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
