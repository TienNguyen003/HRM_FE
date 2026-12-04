import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { EmptyState, ErrorState, LoadingState, Modal, PageHeader, PaginationBar, SearchField, StatusBadge } from '../common/ui';
import PermissionGate from '../common/PermissionGate';
import { notifyWorkflowError } from '../common/workflow';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);
const emptyForm = { name: '', type: 'Other', expires: '' };

const TYPE_VALUES = ['Contract', 'Identity', 'Certificate', 'Other'];
const typeKey = { Contract: 'contract', Identity: 'identity', Certificate: 'certificate', Other: 'other' };

export default function Documents() {
    const { t } = useTranslation(['documents', 'translation']);
    const typeLabel = (type) => t(`types.${typeKey[type] || 'other'}`, { defaultValue: type });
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
            setError(loadError?.message || t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [filters.search, filters.type, page, t]);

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
            toast.error(t('toasts.fileRequired'));
            return;
        }
        setBusy(true);
        try {
            const data = new FormData();
            data.append('file', file);
            data.append('folderName', 'hrm-documents');
            await hrmService.uploadFile(data);
            toast.success(t('toasts.uploaded'));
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
        return (
            <PermissionGate permissions={['FILE_MANAGE', 'EMP_VIEW', 'SELF_VIEW']}>
                <div />
            </PermissionGate>
        );
    }

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                actions={
                    canManage ? (
                        <button type="button" className={cx('btnPrimary')} onClick={() => setModalOpen(true)}>
                            <i className="fas fa-upload" />
                            {t('actions.upload')}
                        </button>
                    ) : null
                }
            />
            <section className={cx('section')}>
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
                        <span>{t('toolbar.type')}</span>
                        <LibrarySelect
                            value={filters.type}
                            onChange={(e) => {
                                setFilters((c) => ({ ...c, type: e.target.value }));
                                setPage(1);
                            }}
                        >
                            <option value="">{t('toolbar.allTypes')}</option>
                            {TYPE_VALUES.map((type) => (
                                <option key={type} value={type}>
                                    {typeLabel(type)}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>
                </div>
                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title={t('states.errorTitle')} description={error} onRetry={load} />
                ) : items.length === 0 ? (
                    <EmptyState title={t('states.emptyTitle')} description={t('states.emptyDescription')} icon="fas fa-folder-open" />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.name')}</th>
                                        <th>{t('columns.type')}</th>
                                        <th>{t('columns.size')}</th>
                                        <th>{t('columns.expires')}</th>
                                        <th>{t('columns.createdBy')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((doc) => (
                                        <tr key={doc.id}>
                                            <td>
                                                <strong>{doc.name}</strong>
                                            </td>
                                            <td>
                                                <StatusBadge status={doc.type}>{typeLabel(doc.type)}</StatusBadge>
                                            </td>
                                            <td>{doc.size || '—'}</td>
                                            <td>{doc.expires || '—'}</td>
                                            <td>{doc.createdBy || '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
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
                    </>
                )}
            </section>

            <Modal open={modalOpen} title={t('modal.title')} onClose={() => setModalOpen(false)}>
                <form onSubmit={upload} className={cx('formGrid')}>
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>{t('form.file')}</span>
                        <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('form.name')}</span>
                        <input value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('form.type')}</span>
                        <LibrarySelect value={form.type} onChange={(e) => setForm((c) => ({ ...c, type: e.target.value }))}>
                            {TYPE_VALUES.map((type) => (
                                <option key={type} value={type}>
                                    {typeLabel(type)}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('form.expires')}</span>
                        <input type="date" value={form.expires} onChange={(e) => setForm((c) => ({ ...c, expires: e.target.value }))} />
                    </label>
                    <div className={cx('formActions')}>
                        <button type="button" className={cx('btnSecondary')} onClick={() => setModalOpen(false)}>
                            {t('actions.cancel')}
                        </button>
                        <button type="submit" className={cx('btnPrimary')} disabled={busy}>
                            {busy && <i className="fas fa-spinner fa-spin" />}
                            {t('actions.submit')}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
