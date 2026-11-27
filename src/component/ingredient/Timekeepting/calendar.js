import classNames from 'classnames/bind';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import { getAllUser, getUser } from '../ingredient';
import { useAuth } from '../../../untils/AuthContext';
import { ErrorState, LoadingState, PageHeader } from '../../hrm/common/ui';
import AttendanceCalendar from '../../hrm/common/AttendanceCalendar.js';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

const currentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const parseDay = (value) => {
    const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return date;
    date.setHours(0, 0, 0, 0);
    return date;
};

const dateKey = (value) => {
    const date = parseDay(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** Walk an inclusive date range, capped so a malformed end date cannot hang the page. */
const eachDate = (start, end, callback) => {
    const cursor = parseDay(start);
    const last = parseDay(end);
    if (Number.isNaN(cursor.getTime()) || Number.isNaN(last.getTime())) return;
    let guard = 0;
    while (cursor <= last && guard < 400) {
        callback(dateKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
        guard += 1;
    }
};

const fetchJson = async (url, token) => {
    const response = await fetch(url, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('REQUEST_FAILED');
    return response.json();
};

function Calendar() {
    const { state, redirectLogin, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['checkIn', 'translation']);

    const [calendar, setCalendar] = useState(null);
    const [users, setUsers] = useState([]);
    const [employeeId, setEmployeeId] = useState('');
    const [month, setMonth] = useState(currentMonth());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const roleName = state.account?.role?.name ?? '';

    const fetchData = useCallback(async (id, selectedMonth) => {
        setLoading(true);
        setError('');
        try {
            const headers = state.user;
            const [holidayData, leaveData, checkData] = await Promise.all([
                fetchJson(`${BASE_URL}holidays?pageNumber=1`, headers),
                fetchJson(`${BASE_URL}day_off_letter/get?employeeId=${encodeURIComponent(id || '')}`, headers),
                fetchJson(`${BASE_URL}checks?pageNumber=1&id=${encodeURIComponent(id || '')}`, headers),
            ]);
            if ([holidayData, leaveData, checkData].some((result) => result?.code !== 303)) throw new Error('LOAD_FAILED');

            const counts = new Map();
            const bump = (key, field) => {
                if (!key) return;
                if (!counts.has(key)) counts.set(key, { present: 0, late: 0, absent: 0, onLeave: 0, remote: 0, holiday: 0 });
                counts.get(key)[field] += 1;
            };

            (holidayData.result || []).forEach((item) => eachDate(item.startTime, item.endTime, (key) => bump(key, 'holiday')));
            (leaveData.result || []).forEach((item) => {
                if (!item.status) return;
                eachDate(item.startTime, item.endTime, (key) => bump(key, 'onLeave'));
            });

            const checks = [...(checkData.result || [])];
            const pageInfo = checkData.page || {};
            const perPage = Number(pageInfo.totalItemsPerPage) || 30;
            const totalPages = Math.min(Math.ceil((Number(pageInfo.totalItems) || checks.length) / perPage), 50);
            for (let page = 2; page <= totalPages; page += 1) {
                const next = await fetchJson(`${BASE_URL}checks?pageNumber=${page}&id=${encodeURIComponent(id || '')}`, headers);
                if (next?.code === 303) checks.push(...(next.result || []));
            }
            checks.forEach((item) => {
                if (Number(item.type) === 1) return;
                bump(dateKey(item.date), 'present');
            });

            const [year, monthIndex] = selectedMonth.split('-').map(Number);
            const daysInMonth = new Date(year, monthIndex, 0).getDate();
            const leading = (new Date(year, monthIndex - 1, 1).getDay() + 6) % 7;
            const cells = [];
            for (let index = 0; index < leading; index += 1) {
                cells.push({ date: `blank-${selectedMonth}-${index}`, day: '' });
            }
            for (let day = 1; day <= daysInMonth; day += 1) {
                const key = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                cells.push({ date: key, day, ...(counts.get(key) || {}) });
            }

            setCalendar({ weekdays: t('calendar.weekdays', { returnObjects: true }), cells });
        } catch {
            setError(t('calendar.loadError'));
        } finally {
            setLoading(false);
        }
    }, [state.user, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        (async () => {
            const list = roleName && isSelfScoped()
                ? [await getUser(state.user, state.account.id)].filter(Boolean)
                : (await getAllUser(state.user)) || [];
            setUsers(list);
            const initialId = state.account?.employee?.id || list[0]?.employee?.id || '';
            setEmployeeId(initialId);
            await fetchData(initialId, currentMonth());
        })();
    }, [state.isAuthenticated, state.loading]);

    const shiftMonth = (delta) => {
        const [year, monthIndex] = month.split('-').map(Number);
        const next = new Date(year, monthIndex - 1 + delta, 1);
        const value = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
        setMonth(value);
        fetchData(employeeId, value);
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('eyebrow')}
                title={t('calendar.title')}
                description={t('calendar.subtitle')}
                actions={
                    <button type="button" className={cx('btnSecondary')} onClick={() => fetchData(employeeId, month)} disabled={loading}>
                        <i className="fas fa-rotate" aria-hidden="true" />{t('calendar.refresh')}
                    </button>
                }
            />

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('calendar.employee')}</h2>
                        <p>{t('calendar.subtitle')}</p>
                    </div>
                    <label className={cx('selectField')}>
                        <LibrarySelect
                            value={employeeId}
                            onChange={(event) => {
                                setEmployeeId(event.target.value);
                                fetchData(event.target.value, month);
                            }}
                        >
                            <option value="">{t('form.selectEmployee')}</option>
                            {users.map((item) => (
                                <option key={item.id} value={item.employee?.id}>
                                    {item.employee?.name}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>
                </div>

                {error ? (
                    <ErrorState title={t('calendar.title')} description={error} onRetry={() => fetchData(employeeId, month)} />
                ) : loading && !calendar ? (
                    <LoadingState rows={6} />
                ) : (
                    <AttendanceCalendar calendar={calendar} month={month} onShift={shiftMonth} />
                )}
            </section>
        </div>
    );
}

export default Calendar;
