import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader, PaginationBar, SearchField, StatusBadge } from '../common/ui';
import PermissionGate from '../common/PermissionGate';
import { notifyWorkflowError } from '../common/workflow';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);
const emptyForm = { name: '', type: 'Other', expires: '' };

/**
 * Documents workspace backed by `/api/documents` and `/api/files/upload`.
 *
 * Managing documents (upload/delete) needs FILE_MANAGE. Reading is also allowed
 * with EMP_VIEW or SELF_VIEW. The BE enforces the same rules server-side.
 */
export default function Documents() {
    const { state, redirectLogin, hasPermission } = useAuth();
    const canManage = hasPermission(['FILE_MANAGE']);
    const canRead = hasPermission(['FILE_MANAGE', 'EMP_VIEW', 'SELF_VIEW']);

    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: 30 });
    const [filters, setFilters] = useState({ search: '', type: '' });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [file, setFile] = useState(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await hrmService.getDocuments?.({ pageNumber: page, pageSize: 30, name: filters.search, type: filters.type });
            const list = Array.isArray(result) ? result : result?.items || [];
            setItems(list);
            const p = result?.page || {};
            setPagination({
                page: Number(p.currentPage) || page,
                totalPages: Number(p.totalPages) || 1,
                total: Number(p.totalItems) || list.length,
                from: 1,
                to: Number(p.totalItems) || list.length,
                pageSize: Number(p.totalItemsPerPage) || 30,
            });
        } catch (loadError) {
            setError(loadError?.message || 'Không thể tải tài liệu.');
        } finally {
            setLoading(false);
        }
    }, [filters.search, filters.type, page]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        if (canRead) load();
    }, [canRead, load, redirectLogin, state.isAuthenticated]);

    const upload = async (event) => {
        event.preventDefault();
        if (!file) {
            toast.error('Vui lòng chọn file.');
            return;
        }
        setBusy(true);
        try {
            const data = new FormData();
            data.append('file', file);
            data.append('folderName', 'hrm-documents');
            await hrmService.uploadFile(data);
            toast.success('Đã tải file lên.');
            setModalOpen(false);
            setFile(null);
            setForm(emptyForm);
            await load();
        } catch (error) {
            notifyWorkflowError(error, 'toasts.uploadError');
        } finally {
            setBusy(false);
        }
    };

    if (!canRead) {
        return <PermissionGate permissions={['FILE_MANAGE', 'EMP_VIEW', 'SELF_VIEW']}><div /></PermissionGate>;
    }

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow="Documents"
                title="Tài liệu nhân sự"
                description="Quản lý tài liệu và file đính kèm."
                actions={canManage ? (
                    <button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}><i className="fas fa-upload" />Tải file lên</button>
                ) : null}
            />
            <section className={cx('section')}>
                <div className={cx('toolbar')}>
                    <SearchField value={filters.search} onChange={(value) => { setFilters((c) => ({ ...c, search: value })); setPage(1); }} placeholder="Tìm tài liệu" />
                    <label className={cx('selectField')}>
                        <span>Loại</span>
                        <LibrarySelect value={filters.type} onChange={(e) => { setFilters((c) => ({ ...c, type: e.target.value })); setPage(1); }}>
                            <option value="">Tất cả</option>
                            <option>Contract</option><option>Identity</option><option>Certificate</option><option>Other</option>
                        </LibrarySelect>
                    </label>
                </div>
                {loading ? <LoadingState rows={6} /> : error ? (
                    <ErrorState title="Không thể tải" description={error} onRetry={load} />
                ) : items.length === 0 ? (
                    <EmptyState title="Không có tài liệu" description="Không có tài liệu nào phù hợp." icon="fas fa-folder-open" />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead><tr><th>Tên</th><th>Loại</th><th>Kích thước</th><th>Hạn</th><th>Người tạo</th></tr></thead>
                                <tbody>
                                    {items.map((doc) => (
                                        <tr key={doc.id}>
                                            <td><strong>{doc.name}</strong></td>
                                            <td><StatusBadge status={doc.type} /></td>
                                            <td>{doc.size || '—'}</td>
                                            <td>{doc.expires || '—'}</td>
                                            <td>{doc.createdBy || '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <PaginationBar page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} from={pagination.from} to={pagination.to} pageSize={pagination.pageSize} onPageChange={setPage} onPageSizeChange={() => setPage(1)} />
                    </>
                )}
            </section>

            <Modal open={modalOpen} title="Tải file lên" onClose={() => setModalOpen(false)}>
                <form onSubmit={upload} className={cx('formGrid')}>
                    <label className={cx('formField', 'formFieldFull')}><span>File</span><input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>
                    <label className={cx('formField')}><span>Tên</span><input value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} /></label>
                    <label className={cx('formField')}><span>Loại</span><LibrarySelect value={form.type} onChange={(e) => setForm((c) => ({ ...c, type: e.target.value }))}><option>Contract</option><option>Identity</option><option>Certificate</option><option>Other</option></LibrarySelect></label>
                    <label className={cx('formField')}><span>Hạn</span><input type="date" value={form.expires} onChange={(e) => setForm((c) => ({ ...c, expires: e.target.value }))} /></label>
                    <div className={cx('formActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>Hủy</button>
                        <button type="submit" className={cx('btnPrimary')} disabled={busy}>{busy && <i className="fas fa-spinner fa-spin" />}Tải lên</button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
