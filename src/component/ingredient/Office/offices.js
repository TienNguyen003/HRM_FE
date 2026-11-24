import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import styles from '../list.module.scss';
import routes from '../../../config/routes';
import { BASE_URL } from '../../../config/config';
import { Page } from '../../layout/pagination/pagination';
import { Status } from '../../layout/status/status';
import { useAuth } from '../../../untils/AuthContext';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

function Offices() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['offices', 'translation']);
    const [tableData, setTableData] = useState([]);
    const [offices, setOffices] = useState([]);
    const [page, setPage] = useState({});
    const [filters, setFilters] = useState({ name: '', status: '' });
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

    const clickDelete = async (id) => {
        const result = window.confirm(t('common.confirmDelete'));
        if (result) handleClickDelete(id);
    };

    const handleClickDelete = async (id) => {
        try {
            const response = await fetch(`${BASE_URL}offices?officeId=${id}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });

            const data = await response.json();
            if (data.code === 303) setTableData((prevData) => prevData.filter((item) => item.id !== id));
        } catch (error) {
            console.log(error);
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
                                                <a href={routes.officesCreate} className={cx('btn')}>
                                                    <i className={cx('fa fa-plus')}></i> {t('common.add')}
                                                </a>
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
                                                    <th scope="col" className={cx('text-center')}>{t('offices.columns.edit')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('offices.columns.delete')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {offices.length === 0 ? (
                                                    <tr><td className={cx('text-center')} colSpan={8}>{t('common.noData')}</td></tr>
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
                                                            <a href={routes.officesEdit.replace(':name', item.id)} className={cx('edit-record')}>
                                                                <i className={cx('fas fa-edit')}></i>
                                                            </a>
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            <button type="button" className={cx('delete-record')} onClick={() => clickDelete(item.id)}>
                                                                <i className="fas fa-trash" aria-hidden="true"></i>
                                                            </button>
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
                                                <Page page={parseInt(page.currentPage || 1, 10)} total={parseInt(page.totalItems || 0, 10)} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </>
    );
}

export default Offices;
