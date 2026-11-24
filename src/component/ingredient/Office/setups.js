import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';

import styles from '../create.module.scss';
import { BASE_URL } from '../../../config/config';
import { isCheck } from '../../globalstyle/checkToken';

const cx = classNames.bind(styles);

function Setups() {
    const { t } = useTranslation(['offices', 'translation']);
    (async function () {
        await isCheck();
    })();

    const [dateCalendar, setDateCalendar] = useState([]);
    const token = localStorage.getItem('authorizationData') || '';

    const getShift = async () => {
        try {
            const response = await fetch(`${BASE_URL}shift?pageNumber=1`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();
            if (data.code === 303) setDateCalendar(data.result);
        } catch (error) {
            console.error('Error fetching roles:', error.message);
        }
    };

    useEffect(() => {
        (async () => {
            await getShift();
        })();
    }, []);

    const addCalendar = (e) => {
        const divParent = e.currentTarget.parentElement;

        const ipTime = divParent.querySelectorAll(`.${cx('ipTime')}`);
        if (ipTime.length > 3) {
            alert(t('setup.maxSlots'));
            return '';
        }

        const newElement = document.createElement('div');
        newElement.className = cx('form-group', 'row', 'no-gutters', 'ipTime');
        newElement.innerHTML = `
                    <div class="${cx('pc-4', 'post-form')}">
                        <div class="${cx('input-group')}">
                            <input
                                type="time"
                                class="${cx('form-control')}"
                                name="time_start_1[]"
                            />
                        </div>
                    </div>
                    <div class="${cx('pc-4', 'post-form')}">
                        <div class="${cx('input-group')}">
                            <input
                                type="time"
                                class="${cx('form-control')}"
                                name="time_end_1[]"
                            />
                        </div>
                    </div>
                    <div class="${cx('pc-2')}">
                        <button
                            type="button"
                            class="${cx('btn', 'btn-danger')}"
                            id="delete-button"
                        >
                            <i class="${cx('fa', 'fa-trash-alt')}"></i>
                        </button>
                    </div>
                `;

        // Chèn thẻ mới vào trước thẻ button
        divParent.insertBefore(newElement, e.currentTarget);

        divParent.addEventListener('click', (event) => {
            if (event.target.closest('#delete-button')) {
                deleteAddCalendar(event.target.closest('#delete-button'));
            }
        });
    };

    const deleteCalendar = (e) => {
        const item = e.currentTarget.parentElement.parentElement;
        item.remove();
    };

    const deleteAddCalendar = (e) => {
        const item = e.parentElement.parentElement;
        item.remove();
    };

    const groupedByDay = dateCalendar.reduce((acc, item) => {
        const day = item.workingDay;
        if (!acc[day]) {
            acc[day] = [];
        }
        acc[day].push(item);
        return acc;
    }, {});

    console.clear();

    return (
        <>
            <div className={cx('content-wrapper')}>
                <section className={cx('content')}>
                    <div className={cx('container-fluid')}>
                        <section className={cx('content-header')}>
                            <h1>{t('setup.title')}</h1>
                        </section>
                        <div className={cx('row', 'no-gutters')}>
                            <div className={cx('pc-12')}>
                                <div className={cx('card', 'cardInfoTop')}>
                                    <div className={cx('card-header')}>
                                        <h3 className={cx('card-title')}>{t('setup.workingTime')}</h3>
                                    </div>
                                    <div className={cx('card-body')}>
                                        <div className={cx('form-group', 'row', 'no-gutters')}>
                                            <label className={cx('pc-2')}></label>
                                            <div className={cx('pc-10')}>
                                                <div className={cx('form-group', 'row', 'no-gutters')}>
                                                    <div className={cx('pc-4')}>
                                                        <label className={cx('pc-12', 'text-center')}>{t('setup.startTime')}</label>
                                                    </div>
                                                    <div className={cx('pc-4')}>
                                                        <label className={cx('pc-12', 'text-center')}>{t('setup.endTime')}</label>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div className={cx('form-group', 'row', 'no-gutters')}>
                                            {Object.entries(groupedByDay).map(([day, items]) => (
                                                <>
                                                    <label className={cx('pc-2')}>{day}:</label>
                                                    <div className={cx('pc-10')}>
                                                        {items.map((item) => (
                                                            <div className={cx('form-group', 'row', 'no-gutters', 'ipTime')} key={item.id}>
                                                                <div className={cx('pc-4', 'post-form')}>
                                                                    <div className={cx('input-group')}>
                                                                        <input
                                                                            type="time"
                                                                            className={cx('form-control')}
                                                                            name="time_start_1[]"
                                                                            defaultValue={item.start}
                                                                        />
                                                                    </div>
                                                                </div>
                                                                <div className={cx('pc-4', 'post-form')}>
                                                                    <div className={cx('input-group')}>
                                                                        <input
                                                                            type="time"
                                                                            className={cx('form-control')}
                                                                            name="time_end_1[]"
                                                                            defaultValue={item.end}
                                                                        />
                                                                    </div>
                                                                </div>
                                                                <div className={cx('pc-2')}>
                                                                    <button
                                                                        type="button"
                                                                        className={cx('btn', 'btn-danger')}
                                                                        id="delete-button"
                                                                        onClick={(e) => deleteCalendar(e)}
                                                                    >
                                                                        <i className={cx('fa', 'fa-trash-alt')}></i>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                        <button
                                                            type="button"
                                                            className={cx('btn', 'btn-success', 'addTimeBtn')}
                                                            onClick={(e) => addCalendar(e)}
                                                        >
                                                            <i className={cx('fas fa-plus')}></i>
                                                        </button>
                                                    </div>
                                                </>
                                            ))}
                                        </div>
                                        <div className={cx('text-center')}>
                                            <button type="submit" className={cx('btn', 'btn-success')}>
                                                {t('setup.update')}
                                            </button>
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

export default Setups;
