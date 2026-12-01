import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import classNames from 'classnames/bind';
import { setI18n, useTranslation } from 'react-i18next';
import i18next from 'i18next';

import routes from '../../config/routes';
import { useAuth } from '../../untils/AuthContext';
import publicEN from '../../locales/en/public.json';
import publicVI from '../../locales/vi/public.json';
import styles from './public.module.scss';

// The app config auto-loads every locale file via webpack's require.context
// and initializes i18next on app boot. In unit tests the pages render without
// App.js, so bootstrap the bundles here when i18next is still uninitialized.
if (!i18next.isInitialized) {
    i18next.init({
        lng: 'vi',
        fallbackLng: 'vi',
        supportedLngs: ['vi', 'en'],
        nonExplicitSupportedLngs: true,
        load: 'languageOnly',
        resources: {
            en: { public: publicEN },
            vi: { public: publicVI },
        },
        interpolation: { escapeValue: false },
    });
    setI18n(i18next);
}

const cx = classNames.bind(styles);

const NAV_ITEMS = [
    { to: routes.home, key: 'nav.home', end: true },
    { to: routes.about, key: 'nav.about' },
    { to: routes.careers, key: 'nav.careers' },
    { to: routes.contact, key: 'nav.contact' },
];

/** Brand mark used by both header and footer. */
export function Brand({ inverse = false }) {
    const { t } = useTranslation(['public', 'translation']);
    return (
        <Link to={routes.home} className={cx('brand', { inverse })} aria-label={t('brand.ariaLabel')}>
            <span className={cx('brandMark')} aria-hidden="true"><i className="fas fa-layer-group" /></span>
            <span className={cx('brandText')}>
                <strong>NORTHSTAR</strong>
                <small>{t('brand.tagline')}</small>
            </span>
        </Link>
    );
}

export default function PublicShell({ children }) {
    const location = useLocation();
    const { t } = useTranslation(['public', 'translation']);
    const { state, logout } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [accountOpen, setAccountOpen] = useState(false);
    const accountRef = useRef(null);

    // Reflect the live auth state so a signed-in Admin/Recruiter sees a
    // Dashboard shortcut instead of the login button on public pages.
    const isAuthenticated = Boolean(state.isAuthenticated);
    const userName = state.account?.employee?.name || state.account?.username || t('nav.defaultUser');
    const userInitial = userName.trim().charAt(0).toUpperCase();
    const userImage = state.account?.employee?.image || '';

    useEffect(() => {
        setMenuOpen(false);
        setAccountOpen(false);
        if (typeof window.scrollTo === 'function') {
            try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch { /* jsdom / non-browser environments */ }
        }
    }, [location.pathname]);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 12);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => {
        document.body.classList.toggle('public-body', true);
        return () => document.body.classList.remove('public-body');
    }, []);

    useEffect(() => {
        if (!accountOpen) return undefined;
        const onPointerDown = (event) => {
            if (accountRef.current && !accountRef.current.contains(event.target)) setAccountOpen(false);
        };
        const onKeyDown = (event) => {
            if (event.key === 'Escape') setAccountOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [accountOpen]);

    return (
        <div className={cx('publicShell')}>
            <a className={cx('skipLink')} href="#main-content">{t('common.skipToContent')}</a>
            <header className={cx('siteHeader', { scrolled })}>
                <div className={cx('container', 'headerInner')}>
                    <Brand />
                    <nav className={cx('mainNav', { open: menuOpen })} aria-label={t('nav.mainAria')}>
                        {NAV_ITEMS.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
                                className={({ isActive }) => cx('navLink', { active: isActive })}
                            >
                                {t(item.key)}
                            </NavLink>
                        ))}
                        {isAuthenticated ? (
                            <NavLink className={cx('btnLoginMobile')} to={routes.dashboardHome}>{t('nav.dashboard')}</NavLink>
                        ) : (
                            <a className={cx('btnLoginMobile')} href={routes.login}>{t('nav.login')}</a>
                        )}
                    </nav>
                    <div className={cx('headerActions')}>
                        {isAuthenticated ? (
                            <div className={cx('accountWrap')} ref={accountRef}>
                                <NavLink className={cx('btnLogin')} to={routes.dashboardHome}>
                                    <i className="fas fa-gauge-high" aria-hidden="true" />
                                    <span>{t('nav.dashboard')}</span>
                                </NavLink>
                                <button
                                    type="button"
                                    className={cx('accountToggle')}
                                    onClick={() => setAccountOpen((value) => !value)}
                                    aria-expanded={accountOpen}
                                    aria-label={t('nav.accountMenuAria')}
                                >
                                    {userImage ? (
                                        <img src={userImage} alt={userName} />
                                    ) : (
                                        <span>{userInitial}</span>
                                    )}
                                    <i className="fas fa-chevron-down" aria-hidden="true" />
                                </button>
                                {accountOpen && (
                                    <div className={cx('accountMenu')} role="menu">
                                        <div className={cx('accountMenuHead')}>
                                            <strong>{userName}</strong>
                                            <small>{state.account?.role?.name || state.account?.username || t('nav.defaultRole')}</small>
                                        </div>
                                        <NavLink className={cx('accountMenuItem')} to={routes.dashboardHome} role="menuitem">
                                            <i className="fas fa-gauge-high" aria-hidden="true" /> {t('nav.enterDashboard')}
                                        </NavLink>
                                        <button type="button" className={cx('accountMenuItem', 'logout')} role="menuitem" onClick={() => { setAccountOpen(false); logout(); }}>
                                            <i className="fas fa-right-from-bracket" aria-hidden="true" /> {t('nav.logout')}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <a className={cx('btnLogin')} href={routes.login}>
                                <i className="fas fa-right-to-bracket" aria-hidden="true" />
                                <span>{t('nav.login')}</span>
                            </a>
                        )}
                        <button
                            type="button"
                            className={cx('menuToggle')}
                            onClick={() => setMenuOpen((value) => !value)}
                            aria-expanded={menuOpen}
                            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
                        >
                            <i className={menuOpen ? 'fas fa-xmark' : 'fas fa-bars'} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </header>

            <main id="main-content" className={cx('siteMain')}>{children}</main>

            <footer className={cx('siteFooter')}>
                <div className={cx('container')}>
                    <div className={cx('footerGrid')}>
                        <div>
                            <Brand inverse />
                            <p className={cx('footerAbout')}>
                                {t('footer.about')}
                            </p>
                            <div className={cx('socials')}>
                                <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook"><i className="fab fa-facebook-f" /></a>
                                <a href="https://linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn"><i className="fab fa-linkedin-in" /></a>
                                <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram"><i className="fab fa-instagram" /></a>
                                <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube"><i className="fab fa-youtube" /></a>
                            </div>
                        </div>
                        <div>
                            <h3>{t('footer.explore')}</h3>
                            <ul className={cx('footerLinks')}>
                                <li><Link to={routes.home}>{t('nav.home')}</Link></li>
                                <li><Link to={routes.about}>{t('nav.about')}</Link></li>
                                <li><Link to={routes.careers}>{t('nav.careers')}</Link></li>
                                <li><Link to={routes.contact}>{t('nav.contact')}</Link></li>
                            </ul>
                        </div>
                        <div>
                            <h3>{t('footer.featuredRoles')}</h3>
                            <ul className={cx('footerLinks')}>
                                <li><Link to={routes.careers}>{t('footer.engineering')}</Link></li>
                                <li><Link to={routes.careers}>{t('footer.productDesign')}</Link></li>
                                <li><Link to={routes.careers}>{t('footer.peopleCulture')}</Link></li>
                                <li><Link to={routes.careers}>{t('footer.finance')}</Link></li>
                            </ul>
                        </div>
                        <div>
                            <h3>{t('footer.contact')}</h3>
                            <ul className={cx('footerContact')}>
                                <li><i className="fas fa-location-dot" /><span>253 Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh</span></li>
                                <li><i className="fas fa-envelope" /><a href="mailto:careers@northstar.io">careers@northstar.io</a></li>
                                <li><i className="fas fa-phone" /><a href="tel:+842838000000">+84 28 3800 0000</a></li>
                                <li><i className="fas fa-clock" /><span>{t('footer.hours')}</span></li>
                            </ul>
                        </div>
                    </div>
                    <div className={cx('footerBottom')}>
                        <span>© {new Date().getFullYear()} Northstar Talent &amp; Culture. {t('footer.rights')}</span>
                        <span>{t('footer.builtWith')}</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}

/** Decorative photo banner shown behind the inner-page hero. */
export function PageHeroBanner({ image }) {
    const { t } = useTranslation(['public', 'translation']);
    return (
        <div className={cx('pageHeroBanner')} style={{ backgroundImage: `url(${image})` }} role="img" aria-label={t('common.heroBannerAria')} />
    );
}

/** Shared section heading used across public pages. */
export function SectionHeading({ eyebrow, title, description, align = 'left', action }) {
    return (
        <div className={cx('sectionHeading', { center: align === 'center' })}>
            <div className={cx('sectionHeadingText')}>
                {eyebrow && <span className={cx('eyebrow')}>{eyebrow}</span>}
                <h2>{title}</h2>
                {description && <p>{description}</p>}
            </div>
            {action && <div className={cx('sectionHeadingAction')}>{action}</div>}
        </div>
    );
}

/** Shared async state components. */
export function LoadingBlock({ rows = 3, label }) {
    const { t } = useTranslation(['public', 'translation']);
    return (
        <div className={cx('stateBlock')} role="status" aria-live="polite">
            <div className={cx('spinner')} aria-hidden="true" />
            <p>{label ?? t('common.loading')}</p>
            <div className={cx('skeletonRows')}>
                {Array.from({ length: rows }).map((_, index) => <span key={index} />)}
            </div>
        </div>
    );
}

export function EmptyBlock({ title, description, action }) {
    return (
        <div className={cx('stateBlock')}>
            <span className={cx('stateIcon')}><i className="fas fa-inbox" aria-hidden="true" /></span>
            <h3>{title}</h3>
            {description && <p>{description}</p>}
            {action}
        </div>
    );
}

export function ErrorBlock({ title, description, onRetry }) {
    const { t } = useTranslation(['public', 'translation']);
    return (
        <div className={cx('stateBlock')}>
            <span className={cx('stateIcon', 'error')}><i className="fas fa-triangle-exclamation" aria-hidden="true" /></span>
            <h3>{title ?? t('common.loadError')}</h3>
            {description && <p>{description}</p>}
            {onRetry && <button type="button" className={cx('btnOutline')} onClick={onRetry}><i className="fas fa-rotate" aria-hidden="true" /> {t('common.retry')}</button>}
        </div>
    );
}
