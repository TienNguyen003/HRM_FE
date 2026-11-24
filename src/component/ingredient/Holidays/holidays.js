import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import styles from '../list.module.scss';
import routes from '../../../config/routes';
import { BASE_URL } from '../../../config/config';
import { Page } from '../../layout/pagination/pagination';
import { useAuth } from '../../../untils/AuthContext';

const cx = classNames.bind(styles);

function Holidays() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation();
    const [tableData, setTableData] = useState([]);
    const [holiday, setHoliday] = useState([]);
    const [page, setPage] = useState({});
    const [nameFilter, setNameFilter] = useState('');
    const location = useLocation();

    const getHoliday = async () => {
        const urlParams = new URLSearchParams(window.location.search);
        const pageNumber = urlParams.get('page') || 1;
        const name = urlParams.get('name') || '';
        setNameFilter(name);

        try {
            const response = await fetch(`${BASE_URL}holidays?pageNumber=${pageNumber}&name=${name}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });

            const data = await response.json();
            if (data.code === 303) {
                setHoliday(data.result || []);
                setPage(data.page || {});
            }
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        !state.isAuthenticated && redirectLogin();
        (async function () {
            await checkRole(state.account.role.permissions, 'HOLI_VIEW', true);
            await new Promise((resolve) => setTimeout(resolve, 1));
            await getHoliday();
        })();
    }, [tableData, state.isAuthenticated, state.loading, location]);

    const clickDelete = async (id) => {
        const result = window.confirm('Bạn có chắc chắn muốn xóa?');
        if (result) handleClickDelete(id);
    };

    const handleClickDelete = async (id) => {
        try {
            const response = await fetch(`${BASE_URL}holidays?holidayId=${id}`, {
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

    return (
        <>
            <div className={cx('content-wrapper')}>
                <section className={cx('content')}>
                    <div className={cx('container-fluid')}>
                        <section className={cx('content-header')}>
                            <h1>
                                {t('common.Holiday')} <small>{t('common.List')}</small>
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
                                                                    placeholder={`${t('common.name')} ${t('common.Holiday')}`}
                                                                    value={nameFilter}
                                                                    onChange={(e) => setNameFilter(e.target.value)}
                                                                />
                                                            </div>
                                                            <div className={cx('pc-2', 'post-form')}>
                                                                <button type="submit" className={cx('btn')}>
                                                                    <i className={cx('fa fa-search')}></i> {t('common.Search')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </form>
                                                </div>
                                            </div>
                                            <div className={cx('pc-2', 'text-right')}>
                                                <a href={routes.holidaysCreate} className={cx('btn')}>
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
                                                    <th scope="col" className={cx('text-center')}>
                                                        {t('common.name')} {t('common.Holiday')}
                                                    </th>
                                                    <th scope="col" className={cx('text-center')}>
                                                        {t('common.Date')} {t('common.Start')}
                                                    </th>
                                                    <th scope="col" className={cx('text-center')}>
                                                        {t('common.Date')} {t('common.End')}
                                                    </th>
                                                    <th scope="col" className={cx('text-center')}>
                                                        {t('common.Total')} {t('common.Time')}
                                                    </th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Edit')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Delete')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {holiday.length === 0 ? (
                                                    <tr><td className={cx('text-center')} colSpan={7}>{t('common.No data', 'No data available')}</td></tr>
                                                ) : holiday.map((item, index) => (
                                                    <tr key={item.id || index}>
                                                        <td className={cx('text-center')}>{(+page.currentPage - 1 || 0) * 30 + index + 1}</td>
                                                        <td className={cx('text-center')}>{item.name}</td>
                                                        <td className={cx('text-center')}>{item.startTime}</td>
                                                        <td className={cx('text-center')}>{item.endTime}</td>
                                                        <td className={cx('text-center', 'm-0')}>{item.totalTime}h</td>
                                                        <td className={cx('text-center')}>
                                                            <a href={routes.holidaysEdit.replace(':name', item.id)} className={cx('edit-record')}>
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
                                                    Showing <b>{Math.min((page.currentPage || 1) * (page.totalItemsPerPage || 0), page.totalItems || 0)}</b> of <b>{page.totalItems || 0}</b> records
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

export default Holidays;
