import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames/bind';

import { publicApiService } from '../../services/publicApiService';
import { BANNER_IMAGES } from './publicImages';
import { EmptyBlock, ErrorBlock, LoadingBlock, PageHeroBanner } from './PublicShell';
import { JobCard } from './HomePage';
import styles from './public.module.scss';

const cx = classNames.bind(styles);
const PAGE_SIZE = 6;

const EMPTY_FILTERS = {
    search: '',
    department: '',
    location: '',
    type: '',
    experience: '',
    sort: 'newest',
    page: 1,
};

export default function CareersPage() {
    const { t } = useTranslation(['public', 'translation', 'ui']);
    const [searchParams, setSearchParams] = useSearchParams();
    const [filters, setFilters] = useState({
        search: searchParams.get('q') || '',
        department: searchParams.get('department') || '',
        location: searchParams.get('location') || '',
        type: searchParams.get('type') || '',
        experience: searchParams.get('experience') || '',
        sort: searchParams.get('sort') || 'newest',
        page: Number(searchParams.get('page')) || 1,
    });
    const [showFilters, setShowFilters] = useState(false);
    const [data, setData] = useState({ items: [], total: 0, departments: [], locations: [], employmentTypes: [], experienceLevels: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await publicApiService.getJobs({ ...filters, page: filters.page, pageSize: PAGE_SIZE });
            setData(result);
        } catch (loadError) {
            setError(loadError?.message || t('careers.loadError'));
        } finally {
            setLoading(false);
        }
    }, [filters, t]);

    useEffect(() => { load(); }, [load]);

    const update = (key, value) => {
        setFilters((current) => ({ ...current, [key]: value, page: 1 }));
    };

    // Keep the URL shareable and SEO-friendly. Compare strings so an identical
    // filter change never triggers another router update / reload cycle.
    useEffect(() => {
        const next = new URLSearchParams();
        Object.entries(filters).forEach(([key, value]) => {
            if (value && !(key === 'page' && value === 1) && !(key === 'sort' && value === 'newest')) next.set(key, String(value));
        });
        const nextString = next.toString();
        if (nextString !== searchParams.toString()) {
            setSearchParams(next, { replace: true });
        }
    }, [filters, searchParams, setSearchParams]);

    const totalPages = Math.max(1, Math.ceil(Number(data.total || 0) / PAGE_SIZE));
    const activeFilterCount = ['department', 'location', 'type', 'experience'].filter((key) => filters[key]).length;
    const hasFilters = Boolean(filters.search || activeFilterCount);
    const clear = () => setFilters({ ...EMPTY_FILTERS });

    const options = useMemo(() => ({
        departments: data.departments?.length ? data.departments : [],
        locations: data.locations?.length ? data.locations : [],
        types: data.employmentTypes?.length ? data.employmentTypes : [],
        experiences: data.experienceLevels?.length ? data.experienceLevels : [],
    }), [data]);

    return (
        <>
            {/* --------------------------------------------------- hero --- */}
            <section className={cx('careersHero')}>
                <PageHeroBanner image={BANNER_IMAGES.careers} />
                <div className={cx('container', 'careersHeroInner')}>
                    <nav className={cx('breadcrumb')} aria-label={t('careers.breadcrumb')}>
                        <a href="/">{t('careers.breadcrumbHome')}</a><i className="fas fa-chevron-right" />
                        <span>{t('job.breadcrumbCareers')}</span>
                    </nav>
                    <span className={cx('careersHeroBadge')}><i className="fas fa-sparkles" aria-hidden="true" /> {t('careers.heroBadge')}</span>
                    <h1 className={cx('careersHeroTitle')}>{t('careers.title')}</h1>
                    <p className={cx('careersHeroText')}>{t('careers.subtitle')}</p>
                    <div className={cx('careersHeroMeta')}>
                        <span><i className="fas fa-briefcase" aria-hidden="true" /> {t('careers.resultSuffix')}</span>
                        <span><i className="fas fa-globe" aria-hidden="true" /> {options.locations.length} {t('careers.location')}</span>
                        <span><i className="fas fa-building" aria-hidden="true" /> {options.departments.length} {t('careers.department')}</span>
                    </div>
                </div>
            </section>

            {/* ----------------------------------------------- listing --- */}
            <section className={cx('section')}>
                <div className={cx('container')}>
                    <div className={cx('careersToolbar')}>
                        <label className={cx('careersSearch')}>
                            <i className="fas fa-magnifying-glass" aria-hidden="true" />
                            <input type="search" value={filters.search} placeholder={t('careers.searchPlaceholder')} onChange={(event) => update('search', event.target.value)} aria-label={t('careers.searchLabel')} />
                        </label>
                        <button
                            type="button"
                            className={cx('filterToggle', { active: showFilters || activeFilterCount > 0 })}
                            onClick={() => setShowFilters((value) => !value)}
                            aria-expanded={showFilters}
                            aria-controls="careers-filters"
                        >
                            <i className="fas fa-sliders" aria-hidden="true" />
                            {t('careers.moreFilters')}
                            {activeFilterCount > 0 && <span className={cx('filterBadge')}>{t('careers.activeFilters', { count: activeFilterCount })}</span>}
                        </button>
                        {hasFilters && (
                            <button type="button" className={cx('clearBtn')} onClick={clear}>
                                <i className="fas fa-xmark" aria-hidden="true" /> {t('careers.clearFilters')}
                            </button>
                        )}
                    </div>

                    {showFilters && (
                        <div className={cx('filterBar')} id="careers-filters">
                            <SelectField label={t('careers.department')} value={filters.department} onChange={(value) => update('department', value)} options={options.departments} />
                            <SelectField label={t('careers.location')} value={filters.location} onChange={(value) => update('location', value)} options={options.locations} />
                            <SelectField label={t('careers.type')} value={filters.type} onChange={(value) => update('type', value)} options={options.types} />
                            <SelectField label={t('careers.experience')} value={filters.experience} onChange={(value) => update('experience', value)} options={options.experiences} />
                            <div className={cx('filterField')}>
                                <span>{t('careers.sortLabel')}</span>
                                <select value={filters.sort} onChange={(event) => update('sort', event.target.value)}>
                                    <option value="newest">{t('careers.sortNewest')}</option>
                                    <option value="deadline">{t('careers.sortDeadline')}</option>
                                    <option value="title">{t('careers.sortTitle')}</option>
                                </select>
                            </div>
                        </div>
                    )}

                    <div className={cx('resultBar')}>
                        <div className={cx('resultText')}>
                            <i className="fas fa-arrow-down-long" aria-hidden="true" />
                            <strong>{t('careers.resultCount', { count: data.total || 0 })}</strong>
                            <span>{t('careers.resultSuffix')}</span>
                        </div>
                    </div>

                    {loading ? (
                        <LoadingBlock rows={6} label={t('careers.loading')} />
                    ) : error ? (
                        <ErrorBlock description={error} onRetry={load} />
                    ) : data.items.length === 0 ? (
                        <EmptyBlock title={t('careers.emptyTitle')} description={t('careers.emptyDescription')} action={<button type="button" className={cx('btnGhost')} onClick={clear}>{t('careers.clearFilters')}</button>} />
                    ) : (
                        <>
                            <div className={cx('jobGrid')}>
                                {data.items.map((job) => <JobCard job={job} key={job.id} />)}
                            </div>
                            {totalPages > 1 && (
                                <nav className={cx('pagination')} aria-label={t('careers.pagination')}>
                                    <button type="button" disabled={filters.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} aria-label={t('aria.previousPage', { ns: 'ui' })}><i className="fas fa-chevron-left" /></button>
                                    {Array.from({ length: totalPages }).map((_, index) => (
                                        <button key={index} type="button" className={filters.page === index + 1 ? cx('pageActive') : ''} onClick={() => setFilters((current) => ({ ...current, page: index + 1 }))}>{index + 1}</button>
                                    ))}
                                    <button type="button" disabled={filters.page >= totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} aria-label={t('aria.nextPage', { ns: 'ui' })}><i className="fas fa-chevron-right" /></button>
                                </nav>
                            )}
                        </>
                    )}
                </div>
            </section>
        </>
    );
}

function SelectField({ label, value, onChange, options }) {
    const { t } = useTranslation(['public', 'translation']);
    return (
        <label className={cx('filterField')}>
            <span>{label}</span>
            <select value={value} onChange={(event) => onChange(event.target.value)}>
                <option value="">{t('careers.all')}</option>
                {options.map((option, index) => <option key={`${option}-${index}`} value={option}>{option}</option>)}
            </select>
        </label>
    );
}
