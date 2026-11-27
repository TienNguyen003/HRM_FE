import classNames from 'classnames/bind';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, MetricCard, Modal, PageHeader, PaginationBar } from '../../hrm/common/ui';
import { CreateRole } from './index';

const cx = classNames.bind(styles);

function Role() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['permissions', 'translation']);

    const [roles, setRoles] = useState([]);
    const [pageInfo, setPageInfo] = useState({ currentPage: 1, totalItems: 0, totalItemsPerPage: 30 });
    const [name, setName] = useState('');
    const [appliedName, setAppliedName] = useState('');
    const [page, setPage] = useState(1);
    const [editor, setEditor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const permissions = state.account?.role?.permissions ?? [];

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const query = new URLSearchParams({ pageNumber: String(page), name: appliedName.toUpperCase() });
            const response = await fetch(`${BASE_URL}roles?${query.toString()}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303 && !Array.isArray(data.result)) throw new Error('LOAD_FAILED');
            setRoles(data.result || []);
            setPageInfo(data.page || { currentPage: page, totalItems: 0, totalItemsPerPage: 30 });
        } catch {
            setError(t('loadError'));
        } finally {
            setLoading(false);
        }
    }, [appliedName, page, state.user, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        checkRole(permissions, 'PERM_VIEW', true);
        setPage(Number(new URLSearchParams(window.location.search).get('page')) || 1);
    }, [state.isAuthenticated, state.loading]);

    useEffect(() => {
        if (state.isAuthenticated && !state.loading) load();
    }, [load, state.isAuthenticated, state.loading]);

    const submit = (event) => {
        event.preventDefault();
        setPage(1);
        setAppliedName(name.toUpperCase());
    };

    const clear = () => {
        setName('');
        setAppliedName('');
        setPage(1);
    };

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            const response = await fetch(`${BASE_URL}roles?name=${encodeURIComponent(confirmTarget)}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('DELETE_FAILED');
            setConfirmTarget(null);
            toast.success(t('deleted'));
            await load();
        } catch {
            toast.error(t('deleteError'));
        } finally {
            setDeleting(false);
        }
    };

    const canAdd = checkRole(permissions, 'PERM_ADD');
    const totalItems = Number(pageInfo.totalItems) || 0;
    const perPage = Number(pageInfo.totalItemsPerPage) || 30;
    const closeEditor = () => { setEditor(null); load(); };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('subtitle')}
                actions={
                    <>
                        {canAdd && <button type="button" className={cx('btnPrimary')} onClick={() => setEditor({ mode: 'create', title: t('form.new') })}><i className="fas fa-plus" aria-hidden="true" />{t('new')}</button>}
                        <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}><i className="fas fa-rotate" aria-hidden="true" />{t('refresh')}</button>
                    </>
                }
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('metrics.total.label')} value={roles.length} detail={t('metrics.total.detail')} icon="fas fa-user-shield" tone="info" />
            </div>

            <section className={cx('section')}>
                <form className={cx('toolbar')} onSubmit={submit}>
                    <label className={cx('formField')}>
                        <span>{t('columns.name')}</span>
                        <input type="search" value={name} placeholder={t('searchPlaceholder')} onChange={(event) => setName(event.target.value.toUpperCase())} />
                    </label>
                    <div className={cx('toolbarActions')}>
                        <button type="submit" className={cx('btnPrimary')}><i className="fas fa-magnifying-glass" aria-hidden="true" />{t('search')}</button>
                        {appliedName && <button type="button" className={cx('btnGhost')} onClick={clear}><i className="fas fa-xmark" aria-hidden="true" />{t('clearFilters')}</button>}
                    </div>
                </form>

                {loading ? (
                    <LoadingState rows={5} />
                ) : error ? (
                    <ErrorState title={t('loadErrorTitle')} description={error} onRetry={load} />
                ) : roles.length === 0 ? (
                    <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} icon="fas fa-user-shield" action={appliedName ? <button type="button" className={cx('btnSecondary')} onClick={clear}>{t('clearFilters')}</button> : null} />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('columns.no')}</th>
                                        <th>{t('columns.name')}</th>
                                        <th>{t('columns.description')}</th>
                                        <th>{t('columns.permissions')}</th>
                                        <th className={cx('actionsHead')}>{t('columns.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {roles.map((item, index) => (
                                        <tr key={item.name || index}>
                                            <td>{(Number(pageInfo.currentPage || page) - 1) * perPage + index + 1}</td>
                                            <td><strong>{item.name}</strong></td>
                                            <td>{item.des || '—'}</td>
                                            <td>{Array.isArray(item.permissions) ? item.permissions.length : 0}</td>
                                            <td>
                                                <div className={cx('tableActions')}>
                                                    <button type="button" className={cx('tableAction')} onClick={() => setEditor({ mode: 'edit', itemId: item.name, title: t('form.edit') })} aria-label={t('form.edit')}>
                                                        <i className="fas fa-pen" aria-hidden="true" />
                                                    </button>
                                                    <button type="button" className={cx('tableAction')} onClick={() => setConfirmTarget(item.name)} aria-label={t('delete')}>
                                                        <i className="fas fa-trash-can" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className={cx('cardList', 'mobileOnly')}>
                            {roles.map((item, index) => (
                                <article className={cx('entityCard')} key={item.name || index}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.name}</strong>
                                            <span>{item.des || '—'}</span>
                                        </div>
                                        <span className="statusBadge status-info">{Array.isArray(item.permissions) ? item.permissions.length : 0}</span>
                                    </div>
                                    <div className={cx('entityCardActions')}>
                                        <button type="button" className={cx('btnSecondary', 'btnSm')} onClick={() => setEditor({ mode: 'edit', itemId: item.name, title: t('form.edit') })}><i className="fas fa-pen" aria-hidden="true" />{t('form.edit')}</button>
                                        <button type="button" className={cx('btnDanger', 'btnSm')} onClick={() => setConfirmTarget(item.name)}><i className="fas fa-trash-can" aria-hidden="true" />{t('delete')}</button>
                                    </div>
                                </article>
                            ))}
                        </div>

                        <PaginationBar
                            page={Number(pageInfo.currentPage || page)}
                            totalPages={Math.max(1, Math.ceil(totalItems / perPage))}
                            total={totalItems}
                            from={(Number(pageInfo.currentPage || page) - 1) * perPage + 1}
                            to={Math.min(Number(pageInfo.currentPage || page) * perPage, totalItems)}
                            pageSize={perPage}
                            onPageChange={setPage}
                        />
                    </>
                )}
            </section>

            <Modal open={Boolean(editor)} size="lg" title={editor?.title || t('form.new')} onClose={closeEditor}>
                {editor && <CreateRole mode={editor.mode} name={editor.itemId} onDone={closeEditor} />}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={t('delete')}
                message={t('confirmDelete')}
                confirmLabel={t('delete')}
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </div>
    );
}

export default Role;
