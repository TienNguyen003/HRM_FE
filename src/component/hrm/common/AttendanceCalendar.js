import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import { LoadingState } from './ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

/**
 * Month grid shared by the Attendance page and the legacy Time table page.
 *
 * `calendar` is expected to contain `weekdays` and `cells`, where each cell has
 * a unique `date` key, a `day` label and optional per-status counts. `holiday`
 * is optional and only rendered when present, so the attendance API payload
 * keeps working unchanged.
 */
export default function AttendanceCalendar({ calendar, month, onShift }) {
    const { t } = useTranslation(['attendance', 'checkIn', 'translation']);
    if (!calendar) return <LoadingState rows={4} />;

    const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

    return (
        <div className={cx('calendarWrap')}>
            <div className={cx('calendarNav')}>
                <button type="button" className={cx('tableAction')} onClick={() => onShift(-1)} aria-label={t('calendar.previousMonth')}><i className="fas fa-chevron-left" aria-hidden="true" /></button>
                <strong>{monthLabel}</strong>
                <button type="button" className={cx('tableAction')} onClick={() => onShift(1)} aria-label={t('calendar.nextMonth')}><i className="fas fa-chevron-right" aria-hidden="true" /></button>
            </div>
            <div className={cx('calendarScroll')} role="region" aria-label={t('calendar.regionAria', { month: monthLabel })} tabIndex={0}>
                <div className={cx('calendarGrid', 'calendarHead')}>
                    {calendar.weekdays.map((day, index) => <div key={`${day}-${index}`} className={cx('calendarHeadCell')}>{day}</div>)}
                </div>
                <div className={cx('calendarGrid')}>
                    {calendar.cells.map((cell) => {
                        const hasData = (cell.present || 0) + (cell.late || 0) + (cell.absent || 0) + (cell.onLeave || 0) + (cell.remote || 0) + (cell.holiday || 0) > 0;
                        return (
                            <div className={cx('calendarCell', { hasData })} key={cell.date}>
                                <span className={cx('calendarDay')}>{cell.day}</span>
                                {hasData && (
                                    <div className={cx('calendarStats')}>
                                        {cell.holiday > 0 && <span className={cx('calendarChip', 'chip-info')}>{t('calendar.holiday')}</span>}
                                        {cell.present > 0 && <span className={cx('calendarChip', 'chip-success')}>{t('calendar.present', { count: cell.present })}</span>}
                                        {cell.late > 0 && <span className={cx('calendarChip', 'chip-warning')}>{t('calendar.late', { count: cell.late })}</span>}
                                        {cell.absent > 0 && <span className={cx('calendarChip', 'chip-danger')}>{t('calendar.absent', { count: cell.absent })}</span>}
                                        {cell.onLeave > 0 && <span className={cx('calendarChip', 'chip-info')}>{t('calendar.leave', { count: cell.onLeave })}</span>}
                                        {cell.remote > 0 && <span className={cx('calendarChip', 'chip-neutral')}>{t('calendar.remote', { count: cell.remote })}</span>}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
