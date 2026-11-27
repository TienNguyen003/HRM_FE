import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import styles from '../list.module.scss';
import { BASE_URL } from '../../../config/config';
import { Page } from '../../layout/pagination/pagination';
import { Status } from '../../layout/status/status';
import { useAuth } from '../../../untils/AuthContext';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';
import { RowAction, RowActions } from '../../hrm/common/RowActions.js';
import { Modal } from '../../hrm/common/ui';
import { ConfirmDialog } from '../../hrm/common/ui';
import { CreateOffice } from './index';


const cx = classNames.bind(styles);

function Offices() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['offices', 'translation']);
    const [tableData, setTableData] = useState([]);
    const [offices, setOffices] = useState([]);
    const [page, setPage] = useState({});
    const [editor, setEditor] = useState(null);
    const [filters, setFilters] = useState({ name: '', status: '' });
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const location = useLocation();

    const getHoliday = async () => {
        const urlParams = new URLSearchParams(window.location.search);
        const pageNumber = urlParams.get('page') || 1;
        const name = urlParams.get('name') || '';
        const status = urlParams.get('status') || '';
        setFilters({ name, status });

        try {
            const response = await fetch(`${BASE_URL}offices?pageNumber=${pageNumber}&name=${name}&status=${status}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });

            const data = await response.json();
            if (data.code === 303) {
                setOffices(data.result || []);
                setPage(data.page || {});
            }
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        !state.isAuthenticated && redirectLogin();
        (async function () {
            await checkRole(state.account.role.permissions, 'OFF_VIEW', true);
            await new Promise((resolve) => setTimeout(resolve, 1));
            await getHoliday();
        })();
    }, [tableData, state.isAuthenticated, state.loading, location]);

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            const response = await fetch(`${BASE_URL}offices?officeId=${confirmTarget}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });

            const data = await response.json();
            if (data.code === 303) {
                setConfirmTarget(null);
                setTableData((prevData) => prevData.filter((item) => item.id !== confirmTarget));
                setOffices((prevData) => prevData.filter((item) => item.id !== confirmTarget));
                await getHoliday();
            } else if (data.code === 'OFFICE_IN_USE') {
                toast.error(t('errors.officeInUse'));
            } else {
                toast.error(data.message || t('common.noData'));
            }
        } catch (error) {
            console.log(error);
        } finally {
            setDeleting(false);
        }
    };

    const changeStatus = (e) => {
        let isCheck = e.target.checked ? 1 : 0;
        handleChangeStt(isCheck, e.target.id);
    };

    const handleChangeStt = async (status, id) => {
        try {
            const response = await fetch(`${BASE_URL}offices/stt?id=${id}&status=${status}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });
        } catch (error) {
            console.error('Error fetching roles:', error.message);
        }
    };

    return (
        <>
            <div className={cx('content-wrapper')}>
                <section className={cx('content')}>
                    <div className={cx('container-fluid')}>
                        <section className={cx('content-header')}>
                            <h1>
                                {t('offices.title')} <small>{t('offices.list')}</small>
                            </h1>
                        </section>
                        <div className={cx('row', 'no-gutters')}>
                            <div className={cx('pc-12', 'm-12')}>
                                <div className={cx('card')}>
                                    <div className={cx('card-header')}>
                                        <div className={cx('row', 'no-gutters')}>
                                            <div className={cx('pc-10', 'm-12')}>
                                                <div id="search">
                                                    <form>
                                                        <div className={cx('row', 'form-group', 'no-gutters')}>
                                                            <div className={cx('pc-3', 'm-5', 'post-form')}>
                                                                <input
                                                                    type="text"
                                                                    className={cx('form-control')}
                                                                    name="name"
                                                                    id="name"
                                                                    placeholder={t('offices.namePlaceholder')}
                                                                    value={filters.name}
                                                                    onChange={(e) => setFilters((c) => ({ ...c, name: e.target.value }))}
                                                                />
                                                            </div>
                                                            <div className={cx('pc-3', 'm-5', 'post-form')}>
                                                                <LibrarySelect className={cx('form-control', 'select')} name="status" id="status" value={filters.status} onChange={(e) => setFilters((c) => ({ ...c, status: e.target.value }))}>
                                                                    <option value="">{t('common.allStatuses')}</option>
                                                                    <option value="1">{t('common.active')}</option>
                                                                    <option value="0">{t('common.inactive')}</option>
                                                                </LibrarySelect>
                                                            </div>
                                                            <div className={cx('pc-2', 'post-form')}>
                                                                <button type="submit" className={cx('btn')}>
                                                                    <i className={cx('fa fa-search')}></i> {t('common.search')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </form>
                                                </div>
                                            </div>
                                            <div className={cx('pc-2', 'text-right')}>
                                                <button type="button" className={cx('btn')} onClick={() => setEditor({ mode: 'create', title: t('common.add') })}>
                                                    <i className={cx('fa fa-plus')}></i> {t('common.add')}
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className={cx('card-body')}>
                                        <div className={cx('table-responsive')}>
                                        <table className={cx('table')}>
                                            <thead>
                                                <tr>
                                                    <th scope="col" className={cx('text-center')}>{t('offices.columns.no')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('offices.columns.name')}</th>
                                                    <th scope="col" className={cx('text-center', 'm-0')}>{t('offices.columns.address')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('offices.columns.email')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('offices.columns.phone')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('offices.columns.status')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Actions')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {offices.length === 0 ? (
                                                    <tr><td className={cx('text-center')} colSpan={7}>{t('common.noData')}</td></tr>
                                                ) : offices.map((item, index) => (
                                                    <tr key={item.id || index}>
                                                        <td className={cx('text-center')}>{(+page.currentPage - 1 || 0) * 30 + index + 1}</td>
                                                        <td className={cx('text-center')}>{item.name}</td>
                                                        <td className={cx('text-center', 'm-0')}>{item.address}</td>
                                                        <td className={cx('text-center')}>{item.email}</td>
                                                        <td className={cx('text-center')}>{item.phone}</td>
                                                        <td className={cx('statusCol')}>
                                                            <Status id={item.id} isStatus={item.status} handleChange={(e) => changeStatus(e)} label={t('common.toggleStatus')} />
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            <RowActions>
                                                                <RowAction icon="fas fa-edit" label={t('common.edit')} onClick={() => setEditor({ mode: 'edit', title: t('common.edit'), itemId: item.id })} />
                                                                <RowAction icon="fas fa-trash" label={t('common.delete')} tone="danger" onClick={() => setConfirmTarget(item.id)} />
                                                            </RowActions>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                        </div>
                                        <div className={cx('pagination', 'pc-12')}>
                                            <div className={cx('pc-7')}>
                                                <p>
                                                    {t('common.showing')} <b>{page.totalItemsPerPage || 0}</b> / <b>{page.totalItems || 0}</b> {t('common.records')}
                                                </p>
                                            </div>
                                            <div className={cx('pc-5')}>
                                                <Page page={parseInt(page.currentPage || 1, 10)} total={parseInt(page.totalPages || 0, 10)} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <Modal
                open={Boolean(editor)}
                size="md"
                title={editor?.title || t('common.button.create')}
                description={t(editor?.mode === 'edit' ? 'officeForm.edit' : 'officeForm.create')}
                onClose={() => { setEditor(null); getHoliday(); }}
            >
                {editor && (
                    <CreateOffice
                        key={`${editor.mode}-${editor.itemId ?? 'new'}`}
                        mode={editor.mode}
                        itemId={editor.itemId}
                        inModal
                        onDone={() => { setEditor(null); getHoliday(); }}
                    />
                )}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={t('common.delete')}
                message={t('common.confirmDelete')}
                confirmLabel={t('common.delete')}
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </>
    );
}

export default Offices;

