import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import styles from '../list.module.scss';
import routes from '../../../config/routes';
import Status from '../../globalstyle/Status/status';
import { BASE_URL } from '../../../config/config';
import { Page } from '../../layout/pagination/pagination';
import { formatter } from '../ingredient';
import { useAuth } from '../../../untils/AuthContext';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

export default function Advances() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation();
    const [advances, setAdvances] = useState([]);
    const [pages, setPages] = useState({});
    const [filters, setFilters] = useState({ name: '', status: '' });
    const path = window.location.pathname.replace('/advances/approvals', 'approvals');
    const location = useLocation();

    //lấy don ung luong
    const fetchData = async (id) => {
        const urlParams = new URLSearchParams(window.location.search);
        const searchParam = urlParams.get('page') || 1;
        const name = urlParams.get('name') || '';
        const status = urlParams.get('status') || '';
        setFilters({ name, status });

        try {
            const response = await fetch(`${BASE_URL}advances?pageNumber=${searchParam}&name=${name}&status=${status}&id=${id}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });

            if (!response.ok) {
                throw new Error('Failed to fetch roles');
            }

            const data = await response.json();
            if (data.code === 303) {
                setPages(data.page || {});
                setAdvances(data.result || []);
            }
        } catch (error) {
            console.error('Error fetching roles:', error.message);
        }
    };

    useEffect(() => {
        !state.isAuthenticated && redirectLogin();
        (async function () {
            await checkRole(state.account.role.permissions, 'ADV_VIEW', true);
            await new Promise((resolve) => setTimeout(resolve, 1));
            await fetchData(checkRole(state.account.role.name, 'NHÂN VIÊN') ? state.account.employee.id : '');
        })();
    }, [state.isAuthenticated, state.loading, location]);

    return (
        <>
            <div className={cx('content-wrapper')}>
                <section className={cx('content')}>
                    <div className={cx('container-fluid')}>
                        <section className={cx('content-header')}>
                            <h1>
                                {t('common.Salary Advance')} <small>{t('common.List')}</small>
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
                                                                    placeholder={t('common.Name')}
                                                                    value={filters.name}
                                                                    onChange={(e) => setFilters((c) => ({ ...c, name: e.target.value }))}
                                                                />
                                                            </div>
                                                            <div className={cx('pc-3', 'm-5', 'post-form')}>
                                                                <LibrarySelect
                                                                    className={cx('form-control', 'select')}
                                                                    name="status"
                                                                    id="status"
                                                                    value={filters.status}
                                                                    onChange={(e) => setFilters((c) => ({ ...c, status: e.target.value }))}
                                                                >
                                                                    <option value="">-- {t('common.Status')} --</option>
                                                                    <option value="0">{t('common.Pending')}</option>
                                                                    <option value="1">{t('common.Approval')}</option>
                                                                    <option value="2">{t('common.Rejected')}</option>
                                                                    <option value="3">{t('common.Cancelled')}</option>
                                                                </LibrarySelect>
                                                            </div>
                                                            <div className={cx('pc-2')}>
                                                                <button type="submit" className={cx('btn')}>
                                                                    <i className={cx('fa fa-search')}></i> {t('common.Search')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </form>
                                                </div>
                                            </div>
                                            <div className={cx('pc-2', 'text-right')}>
                                                <a href={routes.advanceCreate} className={cx('btn')}>
                                                    <i className={cx('fa fa-plus')}></i> {t('common.button.create')}
                                                </a>
                                            </div>
                                        </div>
                                    </div>

                                    <div className={cx('card-body')}>
                                        <div className={cx('table-responsive')}>
                                        <table className={cx('table')}>
                                            <thead>
                                                <tr>
                                                    <th scope="col" className={cx('text-center')}>STT</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Name')}</th>
                                                    <th scope="col" className={cx('text-center', 'm-0')}>
                                                        {t('common.Time')} {t('common.Request')}
                                                    </th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Money')}</th>
                                                    <th scope="col" className={cx('text-center')}>
                                                        {t('common.Approval')} {t('common.By')}
                                                    </th>
                                                    <th scope="col" className={cx('text-center', 'm-0')}>
                                                        {t('common.Time')} {t('common.Approval')}
                                                    </th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Status')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Edit')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {advances.length === 0 ? (
                                                    <tr><td className={cx('text-center')} colSpan={8}>{t('common.No data', 'No data available')}</td></tr>
                                                ) : advances.map((item, index) => (
                                                    <tr className={cx('record-data')} key={item.id || index}>
                                                        <td className={cx('text-center')}>{(+pages.currentPage - 1 || 0) * 30 + index + 1}</td>
                                                        <td className={cx('text-center')}>{item.employee?.name}</td>
                                                        <td className={cx('text-center', 'm-0')}>
                                                            {item.requestTime?.slice(0, 10)} {item.requestTime?.slice(11, 16)}
                                                        </td>
                                                        <td className={cx('text-center')}>{formatter.format(item.money)}</td>
                                                        <td className={cx('text-center')}>{item.approvedBy || '—'}</td>
                                                        <td className={cx('text-center', 'm-0')}>
                                                            {item.approvalTime
                                                                ? `${item.approvalTime.slice(0, 10)} ${item.approvalTime.slice(11, 16)}`
                                                                : '—'}
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            <Status status={item.status} />
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            {path.includes('approvals') ? (
                                                                <a href={routes.advanceApprovalsEdit.replace(':name', item.id)}>
                                                                    <i className={cx('fas fa-eye')}></i>
                                                                </a>
                                                            ) : (
                                                                <a href={routes.advanceEdit.replace(':name', item.id)}>
                                                                    <i className={cx('fas fa-edit')}></i>
                                                                </a>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                        </div>
                                        <div className={cx('pagination', 'pc-12')}>
                                            <div className={cx('pc-7')}>
                                                <p>
                                                    Showing <b>{Math.min((pages.currentPage || 1) * (pages.totalItemsPerPage || 0), pages.totalItems || 0)}</b> of <b>{pages.totalItems || 0}</b> records
                                                </p>
                                            </div>
                                            <div className={cx('pc-5')}>
                                                <Page page={parseInt(pages.currentPage || 1, 10)} total={parseInt(pages.totalItems || 0, 10)} />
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
