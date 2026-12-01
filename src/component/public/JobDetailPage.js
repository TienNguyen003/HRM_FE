import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames/bind';

import routes from '../../config/routes';
import { publicApiService } from '../../services/publicApiService';
import { BANNER_IMAGES } from './publicImages';
import { EmptyBlock, ErrorBlock, LoadingBlock, PageHeroBanner, SectionHeading } from './PublicShell';
import { JobCard } from './HomePage';
import styles from './public.module.scss';

const cx = classNames.bind(styles);

const SECTIONS = [
    { field: 'responsibilities', titleKey: 'job.responsibilities', icon: 'fas fa-list-check', tone: 'indigo' },
    { field: 'requirements', titleKey: 'job.requirements', icon: 'fas fa-bullseye', tone: 'sky' },
    { field: 'benefits', titleKey: 'job.benefits', icon: 'fas fa-gift', tone: 'green' },
];

export default function JobDetailPage() {
    const { t } = useTranslation(['public', 'translation']);
    const { slug } = useParams();
    const [job, setJob] = useState(null);
    const [related, setRelated] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [detail, list] = await Promise.all([
                publicApiService.getJobBySlug(slug),
                publicApiService.getJobs({ pageSize: 20 }),
            ]);
            if (!detail) {
                setJob(null);
                setLoading(false);
                return;
            }
            setJob(detail);
            setRelated((list.items || []).filter((item) => item.slug !== detail.slug && item.department === detail.department).slice(0, 2));
            document.title = t('job.documentTitle', { title: detail.title });
        } catch (loadError) {
            setError(loadError?.message || t('job.loadError'));
        } finally {
            setLoading(false);
        }
    }, [slug, t]);

    useEffect(() => { load(); }, [load]);

    useEffect(() => () => { document.title = t('job.defaultDocumentTitle'); }, [t]);

    if (loading) return <section className={cx('section')}><div className={cx('container')}><LoadingBlock rows={6} /></div></section>;
    if (error) return <section className={cx('section')}><div className={cx('container')}><ErrorBlock description={error} onRetry={load} /></div></section>;
    if (!job) return (
        <section className={cx('section')}>
            <div className={cx('container')}>
                <EmptyBlock
                    title={t('job.notFoundTitle')}
                    description={t('job.notFoundDescription')}
                    action={<Link className={cx('btnGhost')} to={routes.careers}>{t('job.viewOpenJobs')}</Link>}
                />
            </div>
        </section>
    );

    const facts = [
        { icon: 'fas fa-building', label: t('job.department'), value: job.department },
        { icon: 'fas fa-location-dot', label: t('job.location'), value: job.location },
        { icon: 'fas fa-clock', label: t('job.type'), value: job.type },
        ...(job.salary ? [{ icon: 'fas fa-wallet', label: t('job.salary'), value: job.salary }] : []),
        ...(job.deadline ? [{ icon: 'fas fa-calendar-day', label: t('job.deadline'), value: job.deadline }] : []),
        { icon: 'fas fa-users', label: t('job.openings'), value: t('job.openingsValue', { count: job.openings }) },
    ];

    return (
        <>
            {/* ------------------------------------------------ job hero --- */}
            <section className={cx('jobHero')}>
                <PageHeroBanner image={BANNER_IMAGES.job} />
                <div className={cx('container', 'jobHeroInner')}>
                    <nav className={cx('breadcrumb')} aria-label={t('job.breadcrumb')}>
                        <Link to={routes.home}>{t('job.breadcrumbHome')}</Link><i className="fas fa-chevron-right" />
                        <Link to={routes.careers}>{t('job.breadcrumbCareers')}</Link><i className="fas fa-chevron-right" />
                        <span>{job.title}</span>
                    </nav>
                    <div className={cx('jobHeroBody')}>
                        <div className={cx('jobHeroMain')}>
                            <span className={cx('jobHeroBadge')}><i className="fas fa-briefcase" aria-hidden="true" /> {job.department}</span>
                            <h1 className={cx('jobHeroTitle')}>{job.title}</h1>
                            <div className={cx('jobHeroMeta')}>
                                <span><i className="fas fa-location-dot" aria-hidden="true" /> {job.location}</span>
                                <span><i className="fas fa-clock" aria-hidden="true" /> {job.type}</span>
                                {job.experience && <span><i className="fas fa-chart-simple" aria-hidden="true" /> {job.experience}</span>}
                                {job.salary && <span><i className="fas fa-wallet" aria-hidden="true" /> {job.salary}</span>}
                            </div>
                        </div>
                        <div className={cx('jobHeroCta')}>
                            <Link className={cx('btnPrimary', 'jobHeroApply')} to={routes.apply.replace(':slug', job.slug)}>
                                {t('job.applyNow')} <i className="fas fa-arrow-right" aria-hidden="true" />
                            </Link>
                            <span className={cx('jobHeroCtaNote')}><i className="fas fa-circle-check" aria-hidden="true" /> {t('job.applyNote')}</span>
                        </div>
                    </div>
                    <div className={cx('jobHeroFacts')}>
                        {facts.slice(0, 4).map((fact) => (
                            <div key={fact.label}>
                                <i className={fact.icon} aria-hidden="true" />
                                <div><strong>{fact.label}</strong><span>{fact.value}</span></div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* --------------------------------------------- job content --- */}
            <section className={cx('section')}>
                <div className={cx('container', 'detailLayout')}>
                    <div className={cx('detailMain')}>
                        {job.description && (
                            <article className={cx('detailCard', 'detailIntro')}>
                                <span className={cx('detailIntroIcon')}><i className="fas fa-book-open" aria-hidden="true" /></span>
                                <div>
                                    <h2>{t('job.aboutRole')}</h2>
                                    <p>{job.description}</p>
                                </div>
                            </article>
                        )}

                        {SECTIONS.map((section) => (job[section.field]?.length > 0 ? (
                            <article className={cx('detailCard', `section-${section.tone}`)} key={section.field}>
                                <h2>
                                    <span className={cx('detailTitleIcon')}><i className={section.icon} aria-hidden="true" /></span>
                                    {t(section.titleKey)}
                                    <span className={cx('sectionCount')}>{job[section.field].length}</span>
                                </h2>
                                <ul className={cx('detailList')}>
                                    {job[section.field].map((item, index) => <li key={index}>{item}</li>)}
                                </ul>
                            </article>
                        ) : null))}
                    </div>

                    <aside className={cx('detailSide')}>
                        <div className={cx('sideApplyPanel')}>
                            <span className={cx('sideApplyGlow')} aria-hidden="true" />
                            <span className={cx('sideApplyIcon')}><i className="fas fa-rocket" aria-hidden="true" /></span>
                            <h3>{t('job.applyNow')}</h3>
                            <p>{t('job.applyNote')}</p>
                            <Link className={cx('sideApplyCta')} to={routes.apply.replace(':slug', job.slug)}>
                                {t('job.applyNow')} <i className="fas fa-arrow-right" aria-hidden="true" />
                            </Link>
                            {job.deadline && <span className={cx('deadlineChip')}><i className="fas fa-calendar-day" aria-hidden="true" /> {t('job.deadline')}: {job.deadline}</span>}
                        </div>

                        <div className={cx('sideCard', 'sideCardFeatured')}>
                            <h3>{t('job.infoTitle')}</h3>
                            <div className={cx('sideInfo')}>
                                {facts.map((fact) => (
                                    <div key={fact.label}>
                                        <i className={fact.icon} aria-hidden="true" />
                                        <div><strong>{fact.label}</strong><span>{fact.value}</span></div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {job.benefits?.length > 0 && (
                            <div className={cx('sideCard')}>
                                <h3>{t('job.whyApplyTitle')}</h3>
                                <ul className={cx('whyList')}>
                                    {job.benefits.slice(0, 3).map((item, index) => (
                                        <li key={index}><i className="fas fa-circle-check" aria-hidden="true" /> <span>{item}</span></li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <div className={cx('sideCard')}>
                            <h3>{t('job.shareTitle')}</h3>
                            <div className={cx('shareLinks')}>
                                <a href={`mailto:?subject=${encodeURIComponent(job.title)}&body=${encodeURIComponent(window.location.href)}`}>
                                    <i className="fas fa-envelope" aria-hidden="true" /> Email
                                </a>
                                <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer">
                                    <i className="fab fa-linkedin" aria-hidden="true" /> LinkedIn
                                </a>
                                <button type="button" onClick={() => navigator.clipboard?.writeText(window.location.href)}>
                                    <i className="fas fa-link" aria-hidden="true" /> {t('job.copyLink')}
                                </button>
                            </div>
                        </div>
                    </aside>
                </div>
            </section>

            {/* ------------------------------------------------ related --- */}
            {related.length > 0 && (
                <section className={cx('section', 'sectionAlt')}>
                    <div className={cx('container')}>
                        <SectionHeading eyebrow={t('job.relatedEyebrow')} title={t('job.relatedTitle')} description={t('job.relatedDescription')} />
                        <div className={cx('jobGrid')}>
                            {related.map((item) => <JobCard job={item} key={item.id} />)}
                        </div>
                    </div>
                </section>
            )}
        </>
    );
}
