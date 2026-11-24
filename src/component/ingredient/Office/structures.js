import React from 'react';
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

function Structures() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation(['offices', 'translation']);
    const [tableData, setTableData] = useState([]);
    const [structures, setStructures] = useState([]);
    const [page, setPage] = useState([]);
    const location = useLocation();

    const getStructures = async () => {
        const urlParams = new URLSearchParams(window.location.search);
        const page = urlParams.get('page') || 1;
        const name = urlParams.get('name') || '';
        const shortName = urlParams.get('shortName') || '';
        const status = urlParams.get('status') || '';

        document.querySelector('#name').value = name;
        document.querySelector('#shortName').value = shortName;
        document.querySelector('#status').querySelector('option[value="' + status + '"]').selected = true;

        try {
            const response = await fetch(`${BASE_URL}structures?pageNumber=${page}&name=${name}&status=${status}&shortName=${shortName}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });

            const data = await response.json();
            if (data.code === 303) {
                setStructures(data.result);
                setPage(data.page);
            }
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        !state.isAuthenticated && redirectLogin();
        (async function () {
            await checkRole(state.account.role.permissions, 'COMP_VIEW', true);
            await new Promise((resolve) => setTimeout(resolve, 1));
            await getStructures();
        })();
    }, [tableData, state.isAuthenticated, state.loading, location]);

    const clickDelete = async (id) => {
        const result = window.confirm(t('common.confirmDelete'));
        if (result) handleClickDelete(id);
    };

    const handleClickDelete = async (id) => {
        try {
            const response = await fetch(`${BASE_URL}structures?departmentId=${id}`, {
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
            const response = await fetch(`${BASE_URL}structures/stt?id=${id}&status=${status}`, {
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
                                {t('structures.title')} <small>{t('structures.list')}</small>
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
                                                                    placeholder={t('structures.namePlaceholder')}
                                                                />
                                                            </div>
                                                            <div className={cx('pc-3', 'm-5', 'post-form')}>
                                                                <input
                                                                    type="text"
                                                                    className={cx('form-control')}
                                                                    name="shortName"
                                                                    id="shortName"
                                                                    placeholder={t('structures.shortNamePlaceholder')}
                                                                />
                                                            </div>
                                                            <div className={cx('pc-3', 'm-5', 'post-form')}>
                                                                <LibrarySelect className={cx('form-control', 'select')} name="status" id="status">
                                                                    <option value="">{t('common.allStatuses')}</option>
                                                                    <option value="1">{t('common.active')}</option>
                                                                    <option value="0">{t('common.inactive')}</option>
                                                                </LibrarySelect>
                                                            </div>
                                                            <div className={cx('pc-2', 'm-5', 'post-form')}>
                                                                <button type="submit" className={cx('btn')}>
                                                                    <i className={cx('fa fa-search')}></i> {t('common.search')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </form>
                                                </div>
                                            </div>
                                            <div className={cx('pc-2', 'text-right')}>
                                                <a href={routes.officeStructuresCreate} className={cx('btn')}>
                                                    <i className={cx('fa fa-plus')}></i> {t('common.create')}
                                                </a>
                                            </div>
                                        </div>
                                    </div>

                                    <div className={cx('card-body')}>
                                        <table className={cx('table')}>
                                            <thead>
                                                <tr>
                                                    <th scope="col" className={cx('text-center')}>{t('structures.columns.no')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('structures.columns.name')}</th>
                                                    <th scope="col" className={cx('text-center', 'm-0')}>{t('structures.columns.shortName')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('structures.columns.parent')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('structures.columns.status')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('structures.columns.edit')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('structures.columns.delete')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {structures.map((item, index) => (
                                                    <tr key={index}>
                                                        <td className={cx('text-center')}>{(+page.currentPage - 1) * 30 + index + 1}</td>
                                                        <td className={cx('text-center')}>{item.name}</td>
                                                        <td className={cx('text-center', 'm-0')}>{item.shortName}</td>
                                                        <td className={cx('text-center')}>{item.officeI.name}</td>
                                                        <td className={cx('statusCol')}>
                                                            <Status id={item.id} isStatus={item.status} handleChange={(e) => changeStatus(e)} label={t('common.toggleStatus')} />
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            <a href={routes.officeStructuresEdit.replace(':name', item.id)} className={cx('edit-record')}>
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
                                        <div className={cx('pagination', 'pc-12')}>
                                            <div className={cx('pc-7')}>
                                                <p>
                                                    {t('common.showing')} <b>{page.totalItemsPerPage}</b> / <b>{page.totalItems}</b> {t('common.records')}
                                                </p>
                                            </div>
                                            <div className={cx('pc-5')}>
                                                <Page page={parseInt(page.currentPage)} total={parseInt(page.totalItems)} />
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

export default Structures;
