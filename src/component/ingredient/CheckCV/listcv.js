import classNames from 'classnames/bind';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import styles from '../../hrm/hrm-pages.module.scss';
import { BASE_URL } from '../../../config/config';
import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatusBadge } from '../../hrm/common/ui';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

const statusTone = { 0: 'Pending', 1: 'Approved', 2: 'Rejected', 3: 'Cancelled' };

export default function Listcv() {
    const { state } = useAuth();
    const { t } = useTranslation(['cvAssessment', 'translation']);

    const [candidates, setCandidates] = useState([]);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${BASE_URL}disqualified`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.user}` },
            });
            const data = await response.json();
            if (data.code !== 303) throw new Error('LOAD_FAILED');
            setCandidates(data.result || []);
        } catch {
            setError(t('list.loadError'));
        } finally {
            setLoading(false);
        }
    }, [state.user, t]);

    useEffect(() => { load(); }, [load]);

    const query = search.trim().toLowerCase();
    const filtered = candidates.filter((item) => {
        const matchesSearch = !query || `${item.email || ''} ${item.phone || ''}`.toLowerCase().includes(query);
        const matchesStatus = status === '' || String(item.status ?? 0) === status;
        return matchesSearch && matchesStatus;
    });
    const hasFilters = Boolean(query || status);
    const scoredCount = filtered.filter((item) => item.score !== undefined && item.score !== null && item.score !== '').length;

    const clear = () => { setSearch(''); setStatus(''); };

    const statusBadge = (item) => {
        const code = String(item.status ?? 0);
        return (
            <StatusBadge status={statusTone[item.status] || 'Pending'}>
                {t(`list.statuses.${code}`)}
            </StatusBadge>
        );
    };

    const scoreLink = (item) => (
        <Link className={cx('btnSecondary', 'btnSm')} to={routes.candidateScoring.replace(':candidateId', item.candidateId ?? item.id)}>
            <i className="fas fa-star" aria-hidden="true" />{t('list.score')}
        </Link>
    );

    return (
        <div className={cx('hrmPage')}>
            <PageHeader
                eyebrow={t('list.eyebrow')}
                title={t('list.title')}
                description={t('list.subtitle')}
                actions={
                    <button type="button" className={cx('btnSecondary')} onClick={load} disabled={loading}>
                        <i className="fas fa-rotate" aria-hidden="true" />{t('list.refresh')}
                    </button>
                }
            />

            <div className={cx('metricGrid', 'metricGridCompact')}>
                <MetricCard label={t('list.metrics.total.label')} value={filtered.length} detail={t('list.metrics.total.detail')} icon="fas fa-users" tone="info" />
                <MetricCard label={t('list.metrics.scored.label')} value={scoredCount} detail={t('list.metrics.scored.detail')} icon="fas fa-star" tone="success" />
            </div>

            <section className={cx('section')}>
                <div className={cx('toolbar')}>
                    <label className={cx('formField')}>
                        <span>{t('list.search')}</span>
                        <input type="search" value={search} placeholder={t('list.searchPlaceholder')} onChange={(event) => setSearch(event.target.value)} />
                    </label>
                    <label className={cx('formField')}>
                        <span>{t('list.columns.status')}</span>
                        <LibrarySelect value={status} onChange={(event) => setStatus(event.target.value)}>
                            <option value="">{t('list.allStatuses')}</option>
                            {[0, 1, 2, 3].map((code) => <option key={code} value={code}>{t(`list.statuses.${code}`)}</option>)}
                        </LibrarySelect>
                    </label>
                    {hasFilters && <div className={cx('toolbarActions')}><button type="button" className={cx('btnGhost')} onClick={clear}><i className="fas fa-xmark" aria-hidden="true" />{t('list.clearFilters')}</button></div>}
                </div>

                {loading ? (
                    <LoadingState rows={6} />
                ) : error ? (
                    <ErrorState title={t('list.loadErrorTitle')} description={error} onRetry={load} />
                ) : filtered.length === 0 ? (
                    <EmptyState
                        title={t('list.emptyTitle')}
                        description={t('list.emptyDescription')}
                        icon="fas fa-user-slash"
                        action={hasFilters ? <button type="button" className={cx('btnSecondary')} onClick={clear}>{t('list.clearFilters')}</button> : null}
                    />
                ) : (
                    <>
                        <div className={cx('dataTableWrap', 'desktopOnly')}>
                            <table className={cx('dataTable')}>
                                <thead>
                                    <tr>
                                        <th>{t('list.columns.no')}</th>
                                        <th>{t('list.columns.email')}</th>
                                        <th>{t('list.columns.phone')}</th>
                                        <th>{t('list.columns.birthday')}</th>
                                        <th>{t('list.columns.status')}</th>
                                        <th>{t('list.columns.file')}</th>
                                        <th className={cx('actionsHead')}>{t('list.columns.score')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((item, index) => (
                                        <tr key={item.id || item.email || index}>
                                            <td>{index + 1}</td>
                                            <td><strong>{item.email || '—'}</strong></td>
                                            <td>{item.phone || '—'}</td>
                                            <td>{item.dob || '—'}</td>
                                            <td>{statusBadge(item)}</td>
                                            <td>
                                                {item.linkFile ? <a href={item.linkFile} target="_blank" rel="noreferrer">{t('list.viewFile')} <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a> : '—'}
                                            </td>
                                            <td>{scoreLink(item)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className={cx('cardList', 'mobileOnly')}>
                            {filtered.map((item, index) => (
                                <article className={cx('entityCard')} key={item.id || item.email || index}>
                                    <div className={cx('entityCardTop')}>
                                        <div className={cx('entityCardText')}>
                                            <strong>{item.email || '—'}</strong>
                                            <span>{item.phone || '—'} · {item.dob || '—'}</span>
                                        </div>
                                        {statusBadge(item)}
                                    </div>
                                    <div className={cx('entityCardActions')}>
                                        {item.linkFile && <a className={cx('btnSecondary', 'btnSm')} href={item.linkFile} target="_blank" rel="noreferrer"><i className="fas fa-file" aria-hidden="true" />{t('list.viewFile')}</a>}
                                        {scoreLink(item)}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </>
                )}
            </section>
        </div>
    );
}
