import classNames from 'classnames/bind';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader } from '../../hrm/common/ui';
import sharedStyles from '../../hrm/hrm-pages.module.scss';
import styles from './setups.module.scss';

const cx = classNames.bind(sharedStyles);
const sx = classNames.bind(styles);

const MAX_SLOTS = 4;
const WEEK_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

/** Legacy `workingDay` values vary by backend version — map the common
 *  English / Vietnamese spellings, and keep anything unknown as-is. */
const DAY_ALIASES = {
    mon: 'monday', monday: 'monday', 'thứ 2': 'monday', 'thu 2': 'monday', t2: 'monday',
    tue: 'tuesday', tues: 'tuesday', tuesday: 'tuesday', 'thứ 3': 'tuesday', 'thu 3': 'tuesday', t3: 'tuesday',
    wed: 'wednesday', weds: 'wednesday', wednesday: 'wednesday', 'thứ 4': 'wednesday', 'thu 4': 'wednesday', t4: 'wednesday',
    thu: 'thursday', thur: 'thursday', thurs: 'thursday', thursday: 'thursday', 'thứ 5': 'thursday', 'thu 5': 'thursday', t5: 'thursday',
    fri: 'friday', friday: 'friday', 'thứ 6': 'friday', 'thu 6': 'friday', t6: 'friday',
    sat: 'saturday', saturday: 'saturday', 'thứ 7': 'saturday', 'thu 7': 'saturday', t7: 'saturday',
    sun: 'sunday', sunday: 'sunday', 'chủ nhật': 'sunday', 'chu nhat': 'sunday', cn: 'sunday',
};

const normalizeDay = (day) => DAY_ALIASES[String(day ?? '').trim().toLowerCase()] || null;

const dayLabel = (day, t) => {
    const key = normalizeDay(day);
    return key ? t(`setup.days.${key}`) : String(day || '—');
};

const dayOrder = (day) => {
    const key = normalizeDay(day);
    return key ? WEEK_DAYS.indexOf(key) : WEEK_DAYS.length;
};

const toMinutes = (time) => {
    const [hours, minutes] = String(time ?? '').split(':').map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
    return hours * 60 + minutes;
};

const slotMinutes = (slot) => Math.max(0, toMinutes(slot.end) - toMinutes(slot.start));

const formatMinutes = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `${hours}h ${String(rest).padStart(2, '0')}m`;
};

const newId = () => `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function Setups() {
    const { t } = useTranslation(['offices', 'translation']);
    const { state, redirectLogin } = useAuth();

    const [slots, setSlots] = useState([]);
    const [original, setOriginal] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const token = state.user || localStorage.getItem('authorizationData') || '';
    const headers = useMemo(() => ({
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
    }), [token]);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${BASE_URL}shift?pageNumber=1`, { method: 'GET', headers });
            const data = await response.json();
            if (!response.ok || data?.code !== 303) throw new Error('LOAD_FAILED');

            const rows = Array.isArray(data.result) ? data.result : [];
            const next = rows.map((item, index) => ({
                id: item.id ?? `loaded-${index}`,
                workingDay: item.workingDay ?? '',
                start: item.start ?? '',
                end: item.end ?? '',
            }));
            setSlots(next);
            setOriginal(next);
        } catch {
            setError(t('setup.loadError'));
        } finally {
            setLoading(false);
        }
    }, [headers, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const dayGroups = useMemo(() => {
        const grouped = new Map();
        slots.forEach((slot) => {
            const day = String(slot.workingDay ?? '').trim() || 'unknown';
            if (!grouped.has(day)) grouped.set(day, []);
            grouped.get(day).push(slot);
        });
        return [...grouped.entries()]
            .sort(([a], [b]) => dayOrder(a) - dayOrder(b) || a.localeCompare(b))
            .map(([day, daySlots]) => ({ day, label: dayLabel(day, t), slots: daySlots }));
    }, [slots, t]);

    const dirty = useMemo(() => JSON.stringify(slots) !== JSON.stringify(original), [slots, original]);
    const totalMinutes = useMemo(() => slots.reduce((sum, slot) => sum + slotMinutes(slot), 0), [slots]);

    const updateSlot = (id, field, value) => {
        setSlots((current) => current.map((slot) => (slot.id === id ? { ...slot, [field]: value } : slot)));
    };

    const addSlot = (day) => {
        if (slots.filter((slot) => slot.workingDay === day).length >= MAX_SLOTS) {
            toast.warning(t('setup.maxSlots', { max: MAX_SLOTS }));
            return;
        }
        setSlots((current) => [...current, { id: newId(), workingDay: day, start: '08:00', end: '17:00' }]);
    };

    const removeSlot = (id) => {
        setSlots((current) => current.filter((slot) => slot.id !== id));
    };

    const save = async () => {
        const invalid = slots.find((slot) => !slot.start || !slot.end || toMinutes(slot.end) <= toMinutes(slot.start));
        if (invalid) {
            toast.error(t('setup.invalidRange'));
            return;
        }

        setSaving(true);
        try {
            // Legacy shift API follows the same convention as offices/structures:
            // POST /shift, PUT /shift?shiftId=…, DELETE /shift?shiftId=…
            const removed = original.filter((slot) => !slots.some((current) => current.id === slot.id));
            for (const slot of removed) {
                if (String(slot.id).startsWith('new-') || String(slot.id).startsWith('loaded-')) continue;
                const response = await fetch(`${BASE_URL}shift?shiftId=${encodeURIComponent(slot.id)}`, { method: 'DELETE', headers });
                const data = await response.json().catch(() => null);
                if (!response.ok || (data?.code && data.code !== 303)) throw new Error('DELETE_FAILED');
            }

            for (const slot of slots) {
                const isNew = String(slot.id).startsWith('new-') || String(slot.id).startsWith('loaded-');
                const url = isNew ? `${BASE_URL}shift` : `${BASE_URL}shift?shiftId=${encodeURIComponent(slot.id)}`;
                const response = await fetch(url, {
                    method: isNew ? 'POST' : 'PUT',
                    headers,
                    body: JSON.stringify({ workingDay: slot.workingDay, start: slot.start, end: slot.end }),
                });
                const data = await response.json().catch(() => null);
                if (!response.ok || (data?.code && data.code !== 303)) throw new Error('SAVE_FAILED');
            }

            toast.success(t('setup.saved'));
            await load();
        } catch {
            toast.error(t('setup.saveError'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('setup.eyebrow')}
                title={t('setup.titlePage')}
                description={t('setup.description')}
                actions={
                    <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}>
                        <i className="fas fa-rotate" aria-hidden="true" />{t('setup.refresh')}
                    </button>
                }
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('setup.metrics.days.label')} value={dayGroups.length} detail={t('setup.metrics.days.detail')} icon="fas fa-calendar-week" tone="info" />
                <MetricCard label={t('setup.metrics.slots.label')} value={slots.length} detail={t('setup.metrics.slots.detail')} icon="fas fa-clock" tone="primary" />
                <MetricCard label={t('setup.metrics.hours.label')} value={formatMinutes(totalMinutes)} detail={t('setup.metrics.hours.detail')} icon="fas fa-business-time" tone="success" />
            </div>

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('setup.workingTime')}</h2>
                        <p>{t('setup.subtitle')}</p>
                    </div>
                    <span className={sx('slotLimit')}>
                        <i className="fas fa-circle-info" aria-hidden="true" />
                        {t('setup.maxSlots', { max: MAX_SLOTS })}
                    </span>
                </div>

                {loading ? (
                    <LoadingState rows={5} />
                ) : error ? (
                    <ErrorState title={t('setup.loadErrorTitle')} description={error} onRetry={load} />
                ) : dayGroups.length === 0 ? (
                    <EmptyState
                        title={t('setup.emptyTitle')}
                        description={t('setup.emptyDescription')}
                        icon="fas fa-business-time"
                        action={
                            <button type="button" className={cx('btnSecondary')} onClick={() => addSlot('Monday')}>
                                <i className="fas fa-plus" aria-hidden="true" />{t('setup.addSlot')}
                            </button>
                        }
                    />
                ) : (
                    <div className={sx('dayGrid')}>
                        {dayGroups.map((group) => {
                            const dayMinutes = group.slots.reduce((sum, slot) => sum + slotMinutes(slot), 0);
                            return (
                                <article className={sx('dayCard')} key={group.day}>
                                    <header className={sx('dayCardHeader')}>
                                        <span className={sx('dayIcon')} aria-hidden="true"><i className="fas fa-calendar-day" /></span>
                                        <div className={sx('dayHeading')}>
                                            <h3>{group.label}</h3>
                                            <p>{t('setup.slotCount', { count: group.slots.length })}</p>
                                        </div>
                                        {group.slots.length > 0 && <span className={sx('dayHours')}>{formatMinutes(dayMinutes)}</span>}
                                    </header>

                                    <div className={sx('slotList')}>
                                        {group.slots.map((slot, index) => (
                                            <div className={sx('slotRow')} key={slot.id}>
                                                <span className={sx('slotIndex')}>{index + 1}</span>
                                                <label className={sx('slotField')}>
                                                    <span>{t('setup.startTime')}</span>
                                                    <input type="time" value={slot.start} onChange={(event) => updateSlot(slot.id, 'start', event.target.value)} />
                                                </label>
                                                <span className={sx('slotSeparator')} aria-hidden="true"><i className="fas fa-arrow-right" /></span>
                                                <label className={sx('slotField')}>
                                                    <span>{t('setup.endTime')}</span>
                                                    <input type="time" value={slot.end} onChange={(event) => updateSlot(slot.id, 'end', event.target.value)} />
                                                </label>
                                                <button
                                                    type="button"
                                                    className={sx('removeSlot')}
                                                    onClick={() => removeSlot(slot.id)}
                                                    aria-label={t('setup.removeSlot')}
                                                    title={t('setup.removeSlot')}
                                                >
                                                    <i className="fas fa-trash-can" aria-hidden="true" />
                                                </button>
                                            </div>
                                        ))}
                                        {group.slots.length === 0 && <p className={sx('noSlots')}>{t('setup.noSlots')}</p>}
                                    </div>

                                    <button
                                        type="button"
                                        className={sx('addSlot')}
                                        onClick={() => addSlot(group.day)}
                                        disabled={group.slots.length >= MAX_SLOTS}
                                    >
                                        <i className="fas fa-plus" aria-hidden="true" />{t('setup.addSlot')}
                                    </button>
                                </article>
                            );
                        })}
                    </div>
                )}

                <div className={cx('formActions')}>
                    <button type="button" className={cx('btnSecondary')} onClick={() => setSlots(original)} disabled={!dirty || saving}>
                        <i className="fas fa-rotate-left" aria-hidden="true" />{t('setup.reset')}
                    </button>
                    <button type="button" className={cx('btnPrimary')} onClick={save} disabled={!dirty || saving}>
                        {saving && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                        <i className="fas fa-floppy-disk" aria-hidden="true" />{t('setup.update')}
                    </button>
                </div>
            </section>
        </div>
    );
}

export default Setups;
