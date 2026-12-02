import { Link } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import routes from '../../config/routes';
import { BANNER_IMAGES } from './publicImages';
import { PageHeroBanner, SectionHeading } from './PublicShell';
import styles from './public.module.scss';

const cx = classNames.bind(styles);

const PRINCIPLES = [
    { icon: 'fas fa-eye', key: 'about.vision' },
    { icon: 'fas fa-flag', key: 'about.mission' },
    { icon: 'fas fa-gem', key: 'about.values' },
];

const MILESTONES = [
    { year: '2018', key: 'about.milestones.2018' },
    { year: '2020', key: 'about.milestones.2020' },
    { year: '2023', key: 'about.milestones.2023' },
    { year: '2026', key: 'about.milestones.2026' },
];

const STORY_STATS = [
    { value: '2018', labelKey: 'home.about.founded', icon: 'fas fa-flag' },
    { value: '240+', labelKey: 'home.about.staff', icon: 'fas fa-users' },
    { value: '12', labelKey: 'home.about.countries', icon: 'fas fa-globe' },
];

export default function AboutPage() {
    const { t } = useTranslation(['public', 'translation']);

    return (
        <>
            {/* --------------------------------------------------- hero --- */}
            <section className={cx('aboutHero')}>
                <PageHeroBanner image={BANNER_IMAGES.about} />
                <div className={cx('container', 'aboutHeroInner')}>
                    <nav className={cx('breadcrumb')} aria-label={t('nav.breadcrumbAria')}>
                        <Link to={routes.home}>{t('about.home')}</Link><i className="fas fa-chevron-right" />
                        <span>{t('about.about')}</span>
                    </nav>
                    <span className={cx('aboutHeroBadge')}><i className="fas fa-compass" aria-hidden="true" /> {t('about.heroBadge')}</span>
                    <h1 className={cx('aboutHeroTitle')}>{t('about.title')}</h1>
                    <p className={cx('aboutHeroText')}>{t('about.subtitle')}</p>
                    <div className={cx('aboutHeroStats')}>
                        {STORY_STATS.map((stat) => (
                            <div key={stat.value}>
                                <i className={stat.icon} aria-hidden="true" />
                                <strong>{stat.value}</strong>
                                <span>{t(stat.labelKey)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* -------------------------------------------------- story --- */}
            <section className={cx('section')}>
                <div className={cx('container')}>
                    <SectionHeading eyebrow={t('about.storyEyebrow')} title={t('about.storyTitle')} />
                    <div className={cx('aboutGrid')}>
                        <div className={cx('aboutVisual', 'aboutVisualPhoto')} style={{ backgroundImage: `url(${BANNER_IMAGES.story})` }}>
                            <div className={cx('aboutVisualInner')}>
                                <i className="fas fa-people-arrows" aria-hidden="true" />
                                <strong>{t('about.visualTitle')}</strong>
                                <span>{t('about.visualSub')}</span>
                            </div>
                        </div>
                        <div className={cx('aboutStoryText')}>
                            <p className={cx('aboutText')}>{t('about.text1')}</p>
                            <p className={cx('aboutText')}>{t('about.text2')}</p>
                            <div className={cx('principleGrid')}>
                                {PRINCIPLES.map((item, index) => (
                                    <article className={cx('principleCard')} key={item.key}>
                                        <span className={cx('principleIndex')}>0{index + 1}</span>
                                        <span className={cx('principleIcon')}><i className={item.icon} aria-hidden="true" /></span>
                                        <h3>{t(`${item.key}.title`)}</h3>
                                        <p>{t(`${item.key}.text`)}</p>
                                    </article>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ------------------------------------------------ journey --- */}
            <section className={cx('section', 'sectionAlt')}>
                <div className={cx('container')}>
                    <SectionHeading eyebrow={t('about.journeyEyebrow')} title={t('about.journeyTitle')} align="center" />
                    <div className={cx('timeline')}>
                        {MILESTONES.map((item) => (
                            <article className={cx('timelineItem')} key={item.year}>
                                <span className={cx('timelineYear')}>{item.year}</span>
                                {/* <span className={cx('timelineDot')} aria-hidden="true" /> */}
                                <div className={cx('timelineCard')}>
                                    <h3>{t(`${item.key}.title`)}</h3>
                                    <p>{t(`${item.key}.text`)}</p>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* ---------------------------------------------------- cta --- */}
            <section className={cx('ctaBand')}>
                <div className={cx('container', 'ctaInner')}>
                    <h2>{t('about.cta.title')}</h2>
                    <p>{t('about.cta.description')}</p>
                    <Link className={cx('btnPrimary')} to={routes.careers}>
                        {t('home.hero.exploreJobs')} <i className="fas fa-arrow-right" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        </>
    );
}
