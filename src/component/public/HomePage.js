import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import routes from '../../config/routes';
import { publicApiService } from '../../services/publicApiService';
import { EmptyBlock, ErrorBlock, LoadingBlock, SectionHeading } from './PublicShell';
import styles from './public.module.scss';

const cx = classNames.bind(styles);

const WHY_US = [
    { icon: 'fas fa-bolt', key: 'home.why.fast' },
    { icon: 'fas fa-shield-halved', key: 'home.why.transparent' },
    { icon: 'fas fa-people-roof', key: 'home.why.empathetic' },
    { icon: 'fas fa-chart-line', key: 'home.why.growth' },
    { icon: 'fas fa-laptop', key: 'home.why.flexible' },
    { icon: 'fas fa-heart-pulse', key: 'home.why.wellbeing' },
];

const VALUES = [
    { icon: 'fas fa-handshake', key: 'home.values.integrity' },
    { icon: 'fas fa-lightbulb', key: 'home.values.innovation' },
    { icon: 'fas fa-users', key: 'home.values.teamwork' },
    { icon: 'fas fa-bullseye', key: 'home.values.customer' },
];

// Unsplash images are used as decorative backgrounds behind the hero overlay.
// They are intentionally remote so no binary assets need to be committed.
const HERO_SLIDES = [
    'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1400&q=80',
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=80',
    'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=80',
];

const CULTURE_PHOTOS = [
    {
        image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=80',
        titleKey: 'home.culture.workspace',
        subKey: 'home.culture.workspaceSub',
        icon: 'fas fa-building',
    },
    {
        image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80',
        titleKey: 'home.culture.team',
        subKey: 'home.culture.teamSub',
        icon: 'fas fa-users',
    },
    {
        image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=80',
        titleKey: 'home.culture.growth',
        subKey: 'home.culture.growthSub',
        icon: 'fas fa-chart-line',
    },
];

/** Auto-rotating hero slideshow with manual controls. */
function HeroSlider() {
    const { t } = useTranslation(['public', 'translation']);
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        if (paused) return undefined;
        const timer = window.setInterval(() => setIndex((current) => (current + 1) % HERO_SLIDES.length), 6000);
        return () => window.clearInterval(timer);
    }, [paused]);

    const go = (step) => setIndex((current) => (current + step + HERO_SLIDES.length) % HERO_SLIDES.length);

    return (
        <div
            className={cx('heroSlider')}
            role="group"
            aria-roledescription="carousel"
            aria-label={t('home.hero.slider.aria')}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
        >
            {HERO_SLIDES.map((src, slideIndex) => (
                <div
                    key={src}
                    className={cx('heroSlide', { active: slideIndex === index })}
                    style={{ backgroundImage: `url(${src})` }}
                    aria-hidden="true"
                />
            ))}
            <div className={cx('heroSliderShade')} aria-hidden="true" />
            <div className={cx('heroSliderControls')}>
                <button type="button" className={cx('sliderArrow')} onClick={() => go(-1)} aria-label={t('home.hero.slider.previous')}>
                    <i className="fas fa-chevron-left" aria-hidden="true" />
                </button>
                <div className={cx('sliderDots')}>
                    {HERO_SLIDES.map((src, dotIndex) => (
                        <button
                            key={src}
                            type="button"
                            className={cx('sliderDot', { active: dotIndex === index })}
                            onClick={() => setIndex(dotIndex)}
                            aria-label={t('home.hero.slider.goTo', { index: dotIndex + 1 })}
                            aria-current={dotIndex === index}
                        />
                    ))}
                </div>
                <button type="button" className={cx('sliderArrow')} onClick={() => go(1)} aria-label={t('home.hero.slider.next')}>
                    <i className="fas fa-chevron-right" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    className={cx('sliderPlay')}
                    onClick={() => setPaused((value) => !value)}
                    aria-label={paused ? t('home.hero.slider.play') : t('home.hero.slider.pause')}
                >
                    <i className={paused ? 'fas fa-play' : 'fas fa-pause'} aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}

export default function HomePage() {
    const { t } = useTranslation(['public', 'translation']);
    const [featured, setFeatured] = useState([]);
    const [stats, setStats] = useState(null);
    const [testimonials, setTestimonials] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [jobs, numbers, reviews] = await Promise.all([
                publicApiService.getFeaturedJobs(4),
                publicApiService.getStats(),
                publicApiService.getTestimonials(),
            ]);
            setFeatured(jobs);
            setStats(numbers);
            setTestimonials(reviews);
        } catch (loadError) {
            setError(loadError?.message || t('common.loadError'));
        } finally {
            setLoading(false);
        }
    }, [t]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => { load(); }, [load]);

    return (
        <>
            <section className={cx('hero')}>
                <HeroSlider />
                <div className={cx('container', 'heroGrid')}>
                    <div>
                        <span className={cx('heroBadge')}><i className="fas fa-sparkles" aria-hidden="true" /> {t('home.hero.badge')}</span>
                        <h1 className={cx('heroTitle')}>{t('home.hero.titleLine1')}<br /><span>{t('home.hero.titleLine2')}</span></h1>
                        <p className={cx('heroText')}>
                            {t('home.hero.text')}
                        </p>
                        <div className={cx('heroActions')}>
                            <Link className={cx('btnPrimary')} to={routes.careers}>{t('home.hero.exploreJobs')} <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
                            <Link className={cx('btnOutline')} to={routes.about}>{t('home.hero.learnMore')}</Link>
                        </div>
                    </div>
                    <div className={cx('heroVisual')} aria-hidden="true">
                        <div className={cx('heroOrbit')} />
                        <div className={cx('heroCard')}>
                            <div className={cx('heroCardTop')}>
                                <div className={cx('heroAvatarStack')}>
                                    <span>NM</span><span>TA</span><span>LH</span>
                                </div>
                                <div>
                                    <div className={cx('heroCardTitle')}>{t('home.hero.newHires')}</div>
                                    <div className={cx('heroCardSub')}>{t('home.hero.joinedLastYear')}</div>
                                </div>
                            </div>
                            <div className={cx('heroMiniStats')}>
                                <div><strong>12</strong><span>{t('home.hero.openRoles')}</span></div>
                                <div><strong>6</strong><span>{t('home.hero.departments')}</span></div>
                                <div><strong>4.8/5</strong><span>{t('home.hero.rating')}</span></div>
                            </div>
                        </div>
                        <div className={cx('heroFloating', 'heroFloatingOne')}><i className="fas fa-circle-check" /> {t('home.hero.hiringToday')}</div>
                        <div className={cx('heroFloating', 'heroFloatingTwo')}><i className="fas fa-globe" /> {t('home.hero.hybridRemote')}</div>
                    </div>
                </div>
            </section>

            <section className={cx('section')}>
                <div className={cx('container')}>
                    <SectionHeading
                        eyebrow={t('home.about.eyebrow')}
                        title={t('home.about.title')}
                        description={t('home.about.description')}
                        action={<Link className={cx('linkArrow')} to={routes.about}>{t('home.about.link')} <i className="fas fa-arrow-right" aria-hidden="true" /></Link>}
                    />
                    <div className={cx('aboutGrid')}>
                        <div className={cx('aboutVisual')}>
                            <div className={cx('aboutVisualInner')}>
                                <i className="fas fa-people-arrows" aria-hidden="true" />
                                <strong>{t('home.about.visualTitle')}</strong>
                                <span>{t('home.about.visualSub')}</span>
                            </div>
                            <div className={cx('aboutStats')}>
                                <div><strong>2018</strong><span>{t('home.about.founded')}</span></div>
                                <div><strong>240+</strong><span>{t('home.about.staff')}</span></div>
                                <div><strong>12</strong><span>{t('home.about.countries')}</span></div>
                            </div>
                        </div>
                        <div>
                            <p className={cx('aboutText')}>
                                {t('home.about.text')}
                            </p>
                            <div className={cx('missionCard')}>
                                <strong>{t('home.about.visionLabel')}</strong>{t('home.about.vision')}
                            </div>
                            <div className={cx('missionCard')}>
                                <strong>{t('home.about.missionLabel')}</strong>{t('home.about.mission')}
                            </div>
                            <div className={cx('valueGrid')}>
                                {VALUES.map((value) => (
                                    <div className={cx('valueItem')} key={value.key}>
                                        <i className={value.icon} aria-hidden="true" />
                                        <div><strong>{t(`${value.key}.title`)}</strong><p>{t(`${value.key}.description`)}</p></div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className={cx('section', 'sectionAlt')}>
                <div className={cx('container')}>
                    <SectionHeading
                        eyebrow={t('home.why.eyebrow')}
                        title={t('home.why.title')}
                        description={t('home.why.description')}
                        align="center"
                    />
                    <div className={cx('featureGrid')}>
                        {WHY_US.map((feature) => (
                            <article className={cx('featureCard')} key={feature.key}>
                                <span className={cx('featureIcon')}><i className={feature.icon} aria-hidden="true" /></span>
                                <h3 dangerouslySetInnerHTML={{ __html: t(`${feature.key}.title`) }} />
                                <p dangerouslySetInnerHTML={{ __html: t(`${feature.key}.description`) }} />
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className={cx('section')}>
                <div className={cx('container')}>
                    <SectionHeading
                        eyebrow={t('home.culture.eyebrow')}
                        title={t('home.culture.title')}
                        description={t('home.culture.description')}
                        align="center"
                    />
                    <div className={cx('cultureGrid')}>
                        {CULTURE_PHOTOS.map((item) => (
                            <article className={cx('cultureCard')} key={item.image}>
                                <div className={cx('culturePhoto')} style={{ backgroundImage: `url(${item.image})` }}>
                                    <span className={cx('cultureIcon')}><i className={item.icon} aria-hidden="true" /></span>
                                </div>
                                <div className={cx('cultureBody')}>
                                    <h3>{t(item.titleKey)}</h3>
                                    <p>{t(item.subKey)}</p>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className={cx('section', 'sectionAlt')}>
                <div className={cx('container')}>
                    <SectionHeading
                        eyebrow={t('home.jobs.eyebrow')}
                        title={t('home.jobs.title')}
                        description={t('home.jobs.description')}
                        action={<Link className={cx('linkArrow')} to={routes.careers}>{t('home.jobs.viewAll')} <i className="fas fa-arrow-right" aria-hidden="true" /></Link>}
                    />
                    {loading ? (
                        <LoadingBlock rows={4} />
                    ) : error ? (
                        <ErrorBlock description={error} onRetry={load} />
                    ) : featured.length === 0 ? (
                        <EmptyBlock title={t('home.jobs.emptyTitle')} description={t('home.jobs.emptyDescription')} action={<Link className={cx('btnGhost')} to={routes.careers}>{t('home.jobs.viewJobs')}</Link>} />
                    ) : (
                        <div className={cx('jobGrid')}>
                            {featured.map((job) => <JobCard job={job} key={job.id} />)}
                        </div>
                    )}
                </div>
            </section>

            <section className={cx('statsBand')}>
                <div className={cx('container', 'statsGrid')}>
                    <div className={cx('statItem')}><i className="fas fa-briefcase" /><strong>{stats?.openJobs ?? '—'}</strong><span>{t('home.stats.openJobs')}</span></div>
                    <div className={cx('statItem')}><i className="fas fa-users" /><strong>{stats?.totalCandidates ?? '—'}</strong><span>{t('home.stats.candidates')}</span></div>
                    <div className={cx('statItem')}><i className="fas fa-building" /><strong>{stats?.departments ?? '—'}</strong><span>{t('home.stats.departments')}</span></div>
                    <div className={cx('statItem')}><i className="fas fa-user-check" /><strong>{stats?.hiredThisYear ?? '—'}</strong><span>{t('home.stats.hiredThisYear')}</span></div>
                </div>
            </section>

            <section className={cx('section', 'sectionAlt')}>
                <div className={cx('container')}>
                    <SectionHeading
                        eyebrow={t('home.testimonials.eyebrow')}
                        title={t('home.testimonials.title')}
                        description={t('home.testimonials.description')}
                        align="center"
                    />
                    <div className={cx('testimonialGrid')}>
                        {testimonials.map((item) => (
                            <article className={cx('testimonialCard')} key={item.id}>
                                <i className={cx('quoteIcon', 'fas fa-quote-left')} aria-hidden="true" />
                                <blockquote>“{item.quote}”</blockquote>
                                <div className={cx('testimonialAuthor')}>
                                    <span className={cx('avatar')}>{item.initials}</span>
                                    <div><strong>{item.name}</strong><span>{item.role}</span></div>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className={cx('ctaBand')}>
                <div className={cx('container', 'ctaInner')}>
                    <h2>{t('home.cta.title')}</h2>
                    <p>{t('home.cta.description')}</p>
                    <div className={cx('ctaActions')}>
                        <Link className={cx('btnPrimary')} to={routes.careers}>{t('home.hero.exploreJobs')} <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
                        <Link className={cx('btnOutline')} to={routes.contact}>{t('home.cta.contact')}</Link>
                    </div>
                </div>
            </section>
        </>
    );
}

/** Shared job card — also used by the careers listing. */
export function JobCard({ job }) {
    const { t } = useTranslation(['public', 'translation']);
    return (
        <article className={cx('jobCard')}>
            <div className={cx('jobCardTop')}>
                <span className={cx('jobIcon')}><i className="fas fa-briefcase" aria-hidden="true" /></span>
                <div>
                    <h3 className={cx('jobCardTitle')}><Link to={routes.jobDetail.replace(':slug', job.slug)}>{job.title}</Link></h3>
                    <span className={cx('jobDepartment')}>{job.department || 'Northstar'}</span>
                </div>
            </div>
            <div className={cx('jobTags')}>
                <span className={cx('jobTag')}><i className="fas fa-location-dot" aria-hidden="true" />{job.location || t('common.unspecified')}</span>
                <span className={cx('jobTag')}><i className="fas fa-clock" aria-hidden="true" />{job.type}</span>
                {job.experience && <span className={cx('jobTag')}><i className="fas fa-chart-simple" aria-hidden="true" />{job.experience}</span>}
            </div>
            <div className={cx('jobCardFooter')}>
                <div className={cx('jobMeta')}>
                    {job.salary && <span><i className="fas fa-wallet" aria-hidden="true" />{job.salary}</span>}
                    {job.deadline && <span><i className="fas fa-calendar-day" aria-hidden="true" />{t('common.deadline')}{job.deadline}</span>}
                </div>
                <Link className={cx('linkArrow')} to={routes.jobDetail.replace(':slug', job.slug)}>{t('common.details')} <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
            </div>
        </article>
    );
}
