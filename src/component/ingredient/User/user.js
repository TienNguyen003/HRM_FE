import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import styles from '../list.module.scss';
import routes from '../../../config/routes';
import { BASE_URL } from '../../../config/config';
import { getRoles, getStructures } from '../ingredient';
import { Page } from '../../layout/pagination/pagination';
import { Status } from '../../layout/status/status';
import { useAuth } from '../../../untils/AuthContext';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';
import { ConfirmDialog } from '../../hrm/common/ui';

const cx = classNames.bind(styles);

function User() {
    const { state, redirectLogin, checkRole } = useAuth();
    const { t } = useTranslation();
    const [structures, setStructures] = useState([]);
    const [roles, setRoles] = useState([]);
    const [user, setUsers] = useState([]);
    const [pages, setPages] = useState({});
    // Filter values live in React state. They used to be pushed straight into
    // the DOM via `document.querySelector('#name').value = …`, which fought
    // React and THREW a TypeError whenever a <LibrarySelect> had no matching
    // <option> (e.g. a stale bookmark or a role the user can no longer see).
    const [filters, setFilters] = useState({ name: '', username: '', role: '', department: '' });
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const location = useLocation();

    //lấy thông tin user
    const fetchData = async () => {
        const urlParams = new URLSearchParams(window.location.search);
        const searchParam = urlParams.get('page') || 1;
        const name = urlParams.get('name') || '';
        const department = urlParams.get('department') || '';
        const username = urlParams.get('username') || '';
        const role = urlParams.get('role') || '';
        let parts;
        let departmentName = '';
        let addressName = '';
        if (department !== '') {
            parts = department.split(' - ');
            departmentName = parts[0].trim();
            addressName = parts[1] ? parts[1].trim() : '';
        }

        // Seed the controlled filter inputs from the query string.
        setFilters({ name, username, role, department });

        try {
            const response = await fetch(
                `${BASE_URL}users?pageNumber=${searchParam}&name=${name}&department=${departmentName}&username=${username}&role=${role.toUpperCase()}&office=${addressName}`,
                {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${state.user}`,
                    },
                },
            );

            if (!response.ok) {
                throw new Error('Failed to fetch users');
            }

            const data = await response.json();
            if (data.code === 303) {
                setPages(data.page || {});
                setUsers(data.result || []);
            }
        } catch (fetchError) {
            console.error('Error fetching users:', fetchError.message);
        }
    };

    useEffect(() => {
        !state.isAuthenticated && redirectLogin();
        (async function () {
            await checkRole(state.account.role.permissions, 'USER_VIEW', true);
            await getStructures(state.user).then((result) => setStructures(result));
            await getRoles(state.user).then((result) => setRoles(result));
            await new Promise((resolve) => setTimeout(resolve, 1));
            await fetchData();
        })();
    }, [user, state.isAuthenticated, state.loading, location]);

    // xóa người dùng (xác nhận bằng ConfirmDialog)
    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            const response = await fetch(`${BASE_URL}users?userId=${confirmTarget}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
            });

            const data = await response.json();

            if (data.code === 303) {
                setConfirmTarget(null);
                await fetchData();
            }
        } catch (deleteError) {
            console.error('Error deleting user:', deleteError.message);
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
            const response = await fetch(`${BASE_URL}users/stt?id=${id}&status=${status}`, {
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
                                {t('common.Employees')} <small>{t('common.List')}</small>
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
                                                        <input type="hidden" name="search" value="1" />
                                                        <div className={cx('row', 'no-gutters', 'form-group')}>
                                                            <div className={cx('pc-3', 'm-6', 'post-form')}>
                                                                <input
                                                                    type="text"
                                                                    id="name"
                                                                    className={cx('form-control')}
                                                                    placeholder={t('common.Name')}
                                                                    name="name"
                                                                    value={filters.name}
                                                                    onChange={(event) => setFilters((c) => ({ ...c, name: event.target.value }))}
                                                                />
                                                            </div>
                                                            <div className={cx('pc-3', 'm-6', 'post-form')}>
                                                                <input
                                                                    type="text"
                                                                    id="username"
                                                                    className={cx('form-control')}
                                                                    placeholder={t('common.username')}
                                                                    name="username"
                                                                    value={filters.username}
                                                                    onChange={(event) => setFilters((c) => ({ ...c, username: event.target.value }))}
                                                                />
                                                            </div>
                                                            <div className={cx('pc-3', 'm-6', 'post-form')}>
                                                                <LibrarySelect
                                                                    id="structure_id"
                                                                    name="department"
                                                                    className={cx('form-control', 'select')}
                                                                    value={filters.department}
                                                                    onChange={(event) => setFilters((c) => ({ ...c, department: event.target.value }))}
                                                                >
                                                                    <option value="">-- {t('common.Department')} --</option>
                                                                    {structures.map((item, index) => (
                                                                        <option key={index} value={item.name + ' - ' + item.officeI.name}>
                                                                            {item.name} - {item.officeI.name}
                                                                        </option>
                                                                    ))}
                                                                </LibrarySelect>
                                                            </div>
                                                            <div className={cx('pc-3', 'm-6', 'post-form')}>
                                                                <LibrarySelect
                                                                    id="role_id"
                                                                    name="role"
                                                                    className={cx('form-control', 'select')}
                                                                    value={filters.role}
                                                                    onChange={(event) => setFilters((c) => ({ ...c, role: event.target.value }))}
                                                                >
                                                                    <option value="">-- {t('common.Decentralization')} --</option>
                                                                    {roles.map((item) => (
                                                                        <option key={item.name} value={item.name}>
                                                                            {item.name}
                                                                        </option>
                                                                    ))}
                                                                </LibrarySelect>
                                                            </div>
                                                            <div className={cx('pc-12', 'm-12', 'post-form')}>
                                                                <button type="submit" className={cx('btn')}>
                                                                    <i className="fas fa-magnifying-glass" aria-hidden="true"></i> {t('common.Search')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </form>
                                                </div>
                                            </div>
                                            <div className={cx('pc-2', 'text-right')}>
                                                <a className={cx('btn')} href={routes.userCreate}>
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
                                                    <th scope="col" className={cx('text-center')}>{t('common.No')}</th>
                                                    <th scope="col" className={cx('text-center', 'm-0')}>{t('common.username')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Name')}</th>
                                                    <th scope="col" className={cx('text-center', 'm-0')}>{t('common.Decentralization')}</th>
                                                    <th scope="col" className={cx('text-center', 'm-0')}>{t('common.Department')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('nav.Reset password')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Status')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Edit')}</th>
                                                    <th scope="col" className={cx('text-center')}>{t('common.Delete')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {user.length === 0 ? (
                                                    <tr><td className={cx('text-center')} colSpan={9}>{t('common.No data', 'No data available')}</td></tr>
                                                ) : user.map((item, index) => (
                                                    <tr key={item.id} id={`record-${item.id}`}>
                                                        <td className={cx('text-center')}>{(+pages.currentPage - 1 || 0) * 30 + index + 1}</td>
                                                        <td className={cx('text-center', 'm-0')}>{item.username}</td>
                                                        <td className={cx('text-center')}>{item.employee?.name}</td>
                                                        <td className={cx('text-center', 'm-0')}>{item.role?.name}</td>
                                                        <td className={cx('text-center', 'm-0')}>
                                                            {item.employee?.department?.name} {item.employee?.department?.officeI?.name ? `(${item.employee.department.officeI.name})` : ''}
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            <a href={routes.userRsPass.replace(':name', item.id)}>{t('common.Reset')}</a>
                                                        </td>
                                                        <td>
                                                            <Status id={item.id} isStatus={item.status} handleChange={(e) => changeStatus(e)} />
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            <a className={cx('edit-record')} href={routes.userEdit.replace(':name', item.id)}>
                                                                <i className={cx('fas fa-edit')}></i>
                                                            </a>
                                                        </td>
                                                        <td className={cx('text-center')}>
                                                            <button type="button" className={cx('delete-record')} onClick={() => setConfirmTarget(item.id)}>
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
                                                <p dangerouslySetInnerHTML={{ __html: t('common.showingXOfYRecords', {
                                                    from: Math.min((pages.currentPage || 1) * (pages.totalItemsPerPage || 0), pages.totalItems || 0),
                                                    total: pages.totalItems || 0,
                                                }) }} />
                                            </div>
                                            <div className={cx('pc-5')}>
                                                <Page page={parseInt(pages.currentPage || 1, 10)} total={parseInt(pages.totalPages || pages.totalItems || 0, 10)} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={t('common.confirmDeleteTitle')}
                message={t('common.confirmDeleteMessage')}
                confirmLabel={t('common.confirmDelete')}
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </>
    );
}

export default User;
