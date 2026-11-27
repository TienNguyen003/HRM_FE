import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import routesConfig from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { hasAnyPermission } from '../../../untils/permissions';
import { hrmService } from '../../../services/hrmService';
import { NAVIGATION_GROUPS, NAVIGATION_ITEMS, canAccessRoute, isItemActive, resolveBreadcrumbs } from '../navigation';
import i18next from 'i18next';
import { normalizeLanguage } from '../../../config/config_translation';
import styles from './shell.module.scss';
import sidebarStyles from './sidebar.module.scss';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);
const sx = classNames.bind(sidebarStyles);

/** Account avatar: prefer the employee photo, fall back to the initial. */
function UserAvatar({ className, image, initial, label }) {
    if (image) return <img className={className} src={image} alt={label} />;
    return <span className={className} aria-hidden="true">{initial}</span>;
}

/* --------------------------------------------------------------- hooks --- */

/** Tracks a media query so the shell branches on layout, not on raw pixels. */
function useMediaQuery(query) {
    const [matches, setMatches] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches));

    useEffect(() => {
        const list = window.matchMedia(query);
        const onChange = (event) => setMatches(event.matches);
        setMatches(list.matches);
        list.addEventListener('change', onChange);
        return () => list.removeEventListener('change', onChange);
    }, [query]);

    return matches;
}

/** Locks background scroll while a modal or the mobile drawer is open. */
function useScrollLock(locked) {
    useEffect(() => {
        if (!locked) return undefined;
        document.body.classList.add('hrm-scroll-locked');
        return () => document.body.classList.remove('hrm-scroll-locked');
    }, [locked]);
}

/** Dismisses a floating panel on outside click and on Escape. */
function useDismissable(isOpen, onDismiss) {
    const ref = useRef(null);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onPointerDown = (event) => {
            if (ref.current && !ref.current.contains(event.target)) onDismiss();
        };
        const onKeyDown = (event) => {
            if (event.key === 'Escape') onDismiss();
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, onDismiss]);

    return ref;
}

/** Notifies assistive tech when the mobile drawer visibility changes. */
function useAnnouncement(message) {
    useEffect(() => {
        if (!message) return;
        const region = document.getElementById('app-shell-live-region');
        if (region) region.textContent = message;
    }, [message]);
}

/* -------------------------------------------------------------- sidebar --- */

/**
 * Rail tooltip. When the sidebar collapses to the icon rail the labels are
 * hidden visually, so a floating bubble restores the context on hover/focus.
 * It is positioned with viewport coordinates, therefore it can escape the
 * sidebar box and sit over the page content.
 */
function RailTip({ tip }) {
    if (!tip) return null;
    return (
        <div className={sx('railTip')} style={{ top: tip.top, left: tip.left }} aria-hidden="true">
            {tip.label}
        </div>
    );
}

/** One sidebar row, optionally with a nested child list. */
function SidebarItem({ item, isActive, isOpen, railMode, currentPath, onToggle, onNavigate, onShowTip, onHideTip }) {
    const { t } = useTranslation();
    const hasChildren = Boolean(item.children?.length);
    const panelId = `nav-panel-${item.href.replace(/[^a-z0-9]+/gi, '-')}`;
    // Labels are stored as English identifiers in navigation.js; the "nav.*"
    // namespace translates them while the raw label stays the fallback.
    const label = t(`nav.${item.label}`, item.label);
    const childLabel = (child) => t(`nav.${child.label}`, child.label);

    // A parent row is only highlighted when the route does not belong to one of
    // its own children — otherwise the parent and the matching child would
    // light up at the same time (e.g. "CV screening" + "Filter CV").
    const childIsActive = (child) => child.href === currentPath || currentPath.startsWith(`${child.href}/`);
    const hasActiveChild = hasChildren && item.children.some(childIsActive);
    const active = isActive && !hasActiveChild;

    const showTip = (event) => railMode && onShowTip(label, event.currentTarget);
    const hideTip = () => railMode && onHideTip();

    return (
        <li className={sx('navItem', { active })} data-nav-item>
            {hasChildren ? (
                <button
                    type="button"
                    className={sx('navLink')}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={onToggle}
                    onMouseEnter={showTip}
                    onMouseLeave={hideTip}
                    onFocus={showTip}
                    onBlur={hideTip}
                >
                    <i className={sx('navIcon', item.icon)} aria-hidden="true" />
                    <span className={sx('navLabel')}>{label}</span>
                    <i className={sx('caret', { open: isOpen })} aria-hidden="true" />
                </button>
            ) : (
                <Link
                    to={item.href}
                    className={sx('navLink')}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                    onMouseEnter={showTip}
                    onMouseLeave={hideTip}
                    onFocus={showTip}
                    onBlur={hideTip}
                >
                    <i className={sx('navIcon', item.icon)} aria-hidden="true" />
                    <span className={sx('navLabel')}>{label}</span>
                </Link>
            )}

            {hasChildren && (
                <div className={sx('subWrap', { open: isOpen })}>
                    <ul id={panelId} className={sx('subList')}>
                        {item.children.map((child) => {
                            const childActive = childIsActive(child);
                            return (
                                <li key={`${child.href}-${child.label}`}>
                                    <Link
                                        to={child.href}
                                        className={sx('subLink', { active: childActive })}
                                        aria-current={childActive ? 'page' : undefined}
                                        onClick={onNavigate}
                                    >
                                        <span className={sx('subDot')} aria-hidden="true" />
                                        <span className={sx('subLabel')}>{childLabel(child)}</span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </li>
    );
}

/**
 * Sidebar footer — account summary with a compact menu (profile, change
 * password, sign out). It mirrors the topbar menu so the essential account
 * actions stay reachable from the navigation rail.
 */
function SidebarUserMenu({ collapsed, onNavigate }) {
    const { state, logout } = useAuth();
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);

    const close = useCallback(() => setOpen(false), []);
    const menuRef = useDismissable(open, close);

    const userName = state.account?.employee?.name || state.account?.username || t('common.user', 'User');
    const roleName = state.account?.role?.name || '';
    const userInitial = (userName || '?').trim().charAt(0).toUpperCase();
    const userImage = state.account?.employee?.image || '';

    const follow = () => {
        close();
        onNavigate();
    };

    return (
        <div className={sx('userCard', { collapsed })} ref={menuRef}>
            <button
                type="button"
                className={sx('userTrigger')}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`${userName} — account menu`}
                onClick={() => setOpen((value) => !value)}
            >
                <UserAvatar className={sx('userAvatar')} image={userImage} initial={userInitial} label={userName} />
                {!collapsed && (
                    <span className={sx('userMeta')}>
                        <strong>{userName}</strong>
                        <small>{roleName}</small>
                    </span>
                )}
            </button>

            {open && (
                <div className={sx('userMenu')} role="menu" aria-label="Account">
                    <div className={sx('userMenuHead')}>
                        <UserAvatar className={sx('userAvatar', 'lg')} image={userImage} initial={userInitial} label={userName} />
                        <div className={sx('userMenuId')}>
                            <strong>{userName}</strong>
                            <small>{state.account?.username || roleName}</small>
                        </div>
                    </div>
                    <Link className={sx('menuItem')} to={routesConfig.userEdit.replace(':name', state.account?.id || '')} role="menuitem" onClick={follow}>
                        <i className="fas fa-user-pen" aria-hidden="true" /> {t('common.Edit')} {t('common.info', 'info')}
                    </Link>
                    <Link className={sx('menuItem')} to={routesConfig.userChangePass} role="menuitem" onClick={follow}>
                        <i className="fas fa-key" aria-hidden="true" /> {t('common.Change')} {t('common.password', 'password')}
                    </Link>
                    <button type="button" className={sx('menuItem', 'danger')} role="menuitem" onClick={logout}>
                        <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" /> {t('common.button.logout', 'Log out')}
                    </button>
                </div>
            )}
        </div>
    );
}

function Sidebar({ collapsed, isMobile, open, expanded, currentPath, permissions, onToggleGroup, onToggleCollapse, onNavigate, onClose }) {
    const { t } = useTranslation();
    const [tip, setTip] = useState(null);
    const tipTimer = useRef(null);
    const navRef = useRef(null);

    // The icon rail only exists on desktop — on mobile the drawer is always
    // fully expanded.
    const railMode = collapsed && !isMobile;

    // Every item except Dashboard declares a permission list. Empty groups are
    // dropped as well, so a low-privilege account never sees an empty heading.
    const groups = useMemo(
        () =>
            NAVIGATION_GROUPS.map((group) => ({
                ...group,
                items: group.items
                    .filter((item) => hasAnyPermission(permissions, item.permission))
                    .map((item) => ({
                        ...item,
                        children: item.children?.filter((child) => hasAnyPermission(permissions, child.permission || (child.role ? [child.role] : null))),
                    }))
                    .filter((item) => !item.children || item.children.length > 0),
            })).filter((group) => group.items.length > 0),
        [permissions],
    );

    const hideTip = useCallback(() => {
        if (tipTimer.current) clearTimeout(tipTimer.current);
        setTip(null);
    }, []);

    const showTip = useCallback((label, element) => {
        if (!element) return;
        if (tipTimer.current) clearTimeout(tipTimer.current);
        // A short delay prevents the bubble from flickering while the pointer
        // travels across the rail.
        tipTimer.current = setTimeout(() => {
            const rect = element.getBoundingClientRect();
            setTip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 });
        }, 160);
    }, []);

    useEffect(() => () => tipTimer.current && clearTimeout(tipTimer.current), []);

    // The rail is gone when the sidebar expands — drop any pending bubble.
    useEffect(() => {
        if (!railMode) hideTip();
    }, [railMode, hideTip]);

    // A group that opens near the bottom of the rail must reveal its children
    // instead of hiding them behind the footer.
    useEffect(() => {
        if (!expanded) return undefined;
        const timer = setTimeout(() => {
            const nav = navRef.current;
            const panel = document.getElementById(`nav-panel-${expanded.replace(/[^a-z0-9]+/gi, '-')}`);
            if (!nav || !panel) return;
            const navBox = nav.getBoundingClientRect();
            const panelBox = panel.getBoundingClientRect();
            const overflow = panelBox.bottom - (navBox.bottom - 16);
            if (overflow > 0) nav.scrollBy({ top: overflow + 12, behavior: 'smooth' });
        }, 300);
        return () => clearTimeout(timer);
    }, [expanded]);

    // Keep the row of the current page inside the visible part of the rail —
    // the scroll offset survives a collapse/expand cycle.
    useEffect(() => {
        const nav = navRef.current;
        if (!nav) return;
        const active = nav.querySelector('[aria-current="page"]');
        const target = active ? active.closest('[data-nav-item]') : null;
        if (!target) {
            nav.scrollTop = 0;
            return;
        }
        const navBox = nav.getBoundingClientRect();
        const itemBox = target.getBoundingClientRect();
        if (itemBox.top < navBox.top) nav.scrollTop -= navBox.top - itemBox.top + 8;
        else if (itemBox.bottom > navBox.bottom) nav.scrollTop += itemBox.bottom - navBox.bottom + 8;
    }, [railMode, currentPath]);

    return (
        <>
            {isMobile && open && <button type="button" className={sx('scrim')} aria-label={t('shell.closeNav', 'Close navigation')} onClick={onClose} />}
            <aside
                id="app-sidebar"
                className={sx('sidebar', { collapsed: railMode, 'is-mobile': isMobile, open })}
                aria-label={t('shell.mainNav', 'Main navigation')}
            >
                <div className={sx('brand')}>
                    <span className={sx('brandIdentity')}>
                        <span className={sx('brandMark')} aria-hidden="true">
                            H
                        </span>
                        <span className={sx('brandText')}>
                            <strong>HRM</strong>
                            <small>{t('shell.brandTagline', 'Human Resources')}</small>
                        </span>
                    </span>

                    <button
                        type="button"
                        className={sx('brandToggle')}
                        aria-label={isMobile ? t('shell.closeNav', 'Close navigation') : t('shell.toggleSidebar', 'Collapse sidebar')}
                        aria-controls="app-sidebar"
                        onClick={isMobile ? onClose : onToggleCollapse}
                    >
                        <i className={isMobile ? 'fas fa-xmark' : 'fas fa-chevron-left'} aria-hidden="true" />
                    </button>
                </div>

                <nav className={sx('navScroll')} aria-label={t('shell.sections', 'Sections')} ref={navRef} onScroll={hideTip}>
                    {groups.map((group) => (
                        <div className={sx('group')} key={group.id}>
                            <h2 className={sx('groupLabel')}>
                                <span>{t(`nav.${group.label}`, group.label)}</span>
                            </h2>
                            <ul className={sx('groupList')}>
                                {group.items.map((item) => (
                                    <SidebarItem
                                        key={item.href}
                                        item={item}
                                        isActive={isItemActive(item.href, currentPath)}
                                        isOpen={expanded === item.href}
                                        railMode={railMode}
                                        currentPath={currentPath}
                                        onToggle={() => onToggleGroup(item.href)}
                                        onNavigate={onNavigate}
                                        onShowTip={showTip}
                                        onHideTip={hideTip}
                                    />
                                ))}
                            </ul>
                        </div>
                    ))}
                </nav>

                <div className={sx('sidebarFooter')}>
                    <SidebarUserMenu collapsed={railMode} onNavigate={onNavigate} />
                </div>

                <RailTip tip={tip} />
            </aside>
        </>
    );
}

/* ------------------------------------------------------------- topbar ---- */

function Topbar({ currentPath, isMobile, drawerOpen, onToggleDrawer, onToggleCollapse, onOpenSearch }) {
    const { state, logout } = useAuth();
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [unread, setUnread] = useState(0);
    // Normalize so values like "en-US" (navigator/detector) always match one
    // of the <option> values below.
    const [language, setLanguage] = useState(() => {
        const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('language') : null;
        return normalizeLanguage(stored || i18n.resolvedLanguage || i18n.language);
    });

    // Only call changeLanguage when the selection actually differs from what
    // i18next is using. This avoids the mount-time call re-applying a stale
    // value and racing the detector.
    useEffect(() => {
        if (normalizeLanguage(i18n.resolvedLanguage || i18n.language) !== language) {
            i18next.changeLanguage(language);
        }
    }, [language, i18n]);

    // Keep the selector in sync if the language is changed elsewhere (login
    // page, another tab, a future settings screen).
    useEffect(() => {
        const onLanguageChanged = (nextLanguage) => setLanguage(normalizeLanguage(nextLanguage));
        i18n.on('languageChanged', onLanguageChanged);
        return () => i18n.off('languageChanged', onLanguageChanged);
    }, [i18n]);

    const closeMenu = useCallback(() => setMenuOpen(false), []);
    const menuRef = useDismissable(menuOpen, closeMenu);

    // Guarded so a fast navigation cannot resolve the count out of order.
    useEffect(() => {
        let active = true;
        hrmService
            .getUnreadNotificationCount()
            .then((count) => {
                if (active) setUnread(count);
            })
            .catch(() => {
                if (active) setUnread(0);
            });
        return () => {
            active = false;
        };
    }, [currentPath]);

    const crumbs = resolveBreadcrumbs(currentPath);
    const userName = state.account?.employee?.name || state.account?.username || t('common.user', 'User');
    const userInitial = (userName || '?').trim().charAt(0).toUpperCase();
    const userImage = state.account?.employee?.image || '';

    return (
        <header className={cx('topbar')}>
            <div className={cx('topbarLeft')}>
                <button
                    type="button"
                    id="app-sidebar-toggle"
                    className={cx('iconButton')}
                    aria-label={
                        isMobile
                            ? drawerOpen
                                ? t('shell.closeNav', 'Close navigation')
                                : t('shell.openNav', 'Open navigation')
                            : t('shell.toggleSidebar', 'Toggle sidebar')
                    }
                    aria-expanded={isMobile ? drawerOpen : undefined}
                    aria-controls="app-sidebar"
                    onClick={isMobile ? onToggleDrawer : onToggleCollapse}
                >
                    <i className={cx('bars', { open: drawerOpen || undefined })} aria-hidden="true" />
                </button>

                <nav className={cx('breadcrumb')} aria-label={t('shell.mainNav', 'Breadcrumb')}>
                    <ol>
                        {crumbs.map((crumb, index) => {
                            const isLast = index === crumbs.length - 1;
                            const crumbLabel = t(`nav.${crumb.label}`, crumb.label);
                            return (
                                <li key={`${crumb.label}-${index}`}>
                                    {crumb.href && !isLast ? (
                                        <Link to={crumb.href}>{crumbLabel}</Link>
                                    ) : (
                                        <span aria-current={isLast ? 'page' : undefined}>{crumbLabel}</span>
                                    )}
                                    {!isLast && <i className={cx('crumbSep')} aria-hidden="true" />}
                                </li>
                            );
                        })}
                    </ol>
                </nav>
            </div>

            <div className={cx('topbarRight')}>
                <button type="button" className={cx('searchTrigger')} onClick={onOpenSearch} aria-label={t('shell.searchAria', 'Search the application')}>
                    <i className="fas fa-magnifying-glass" aria-hidden="true" />
                    <span>{t('shell.search', 'Search')}</span>
                    <kbd>Ctrl K</kbd>
                </button>

                <button
                    type="button"
                    className={cx('iconButton', 'bell')}
                    aria-label={
                        unread > 0
                            ? t('shell.notificationsUnread', { count: unread, defaultValue: `Notifications, ${unread} unread` })
                            : t('shell.notifications', 'Notifications')
                    }
                    onClick={() => navigate(routesConfig.notifications)}
                >
                    <>
                        <i className="far fa-bell" aria-hidden="true" />
                        {unread > 0 && <span className={cx('bellBadge')}>{unread > 9 ? '9+' : unread}</span>}
                    </>
                </button>

                <LibrarySelect
                    value={language}
                    onChange={(e) => {
                        setLanguage(normalizeLanguage(e.target.value));
                    }}
                    aria-label={t('shell.language', 'Language')}
                >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                </LibrarySelect>
                <div className={cx('userMenu')} ref={menuRef}>
                    <button
                        type="button"
                        className={cx('userTrigger')}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        onClick={() => setMenuOpen((open) => !open)}
                    >
                        <UserAvatar className={cx('userAvatar')} image={userImage} initial={userInitial} label={userName} />
                        <span className={cx('userText')}>
                            <strong>{userName}</strong>
                            <small>{state.account?.role?.name || ''}</small>
                        </span>
                        <i className={cx('chevron', { open: menuOpen })} aria-hidden="true" />
                    </button>

                    {menuOpen && (
                        <div className={cx('dropdown')} role="menu" aria-label={t('shell.account', 'Account')}>
                            <div className={cx('dropdownHead')}>
                                <UserAvatar className={cx('userAvatar', 'lg')} image={userImage} initial={userInitial} label={userName} />
                                <div>
                                    <strong>{userName}</strong>
                                    <small>{state.account?.username || ''}</small>
                                </div>
                            </div>
                            <Link
                                className={cx('dropdownItem')}
                                to={routesConfig.userEdit.replace(':name', state.account?.id || '')}
                                role="menuitem"
                                onClick={closeMenu}
                            >
                                <i className="fas fa-user-pen" aria-hidden="true" /> {t('common.Edit')} {t('common.info', 'info')}
                            </Link>
                            <Link className={cx('dropdownItem')} to={routesConfig.userChangePass} role="menuitem" onClick={closeMenu}>
                                <i className="fas fa-key" aria-hidden="true" /> {t('common.Change')} {t('common.password', 'password')}
                            </Link>
                            <button type="button" className={cx('dropdownItem', 'danger')} role="menuitem" onClick={logout}>
                                <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" /> {t('common.button.logout', 'Log out')}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}

/* ---------------------------------------------------------- quick search -- */

function QuickSearch({ open, query, onQueryChange, onClose }) {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { state } = useAuth();
    const inputRef = useRef(null);
    const [activeIndex, setActiveIndex] = useState(0);

    useScrollLock(open);

    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);

    const items = useMemo(() => {
        if (!state.user) return [];
        return NAVIGATION_ITEMS.filter(
            (item) =>
                hasAnyPermission(permissions, item.permission) &&
                hasAnyPermission(permissions, item.parentPermission) &&
                hasAnyPermission(permissions, item.role && [item.role]),
        );
    }, [permissions, state.user]);

    const results = useMemo(() => {
        const term = query.trim().toLowerCase();
        if (!term) return items.slice(0, 8);
        // Match against the raw label AND its translated form, so typing
        // either "leave" or "nghỉ phép" finds the same entry.
        return items
            .filter((item) =>
                `${item.label} ${item.group} ${t(`nav.${item.label}`, item.label)} ${t(`nav.${item.group}`, item.group)}`.toLowerCase().includes(term),
            )
            .slice(0, 8);
    }, [items, query, t]);

    useEffect(() => {
        if (!open) {
            setActiveIndex(0);
            return undefined;
        }
        const frame = requestAnimationFrame(() => inputRef.current?.focus());
        return () => cancelAnimationFrame(frame);
    }, [open]);

    useEffect(() => {
        setActiveIndex(0);
    }, [query]);

    if (!open) return null;

    const go = (href) => {
        navigate(href);
        onClose();
    };

    // Arrow keys move the highlight, Enter opens, Escape closes — the palette is
    // fully usable without a mouse.
    const onKeyDown = (event) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActiveIndex((index) => (results.length ? (index + 1) % results.length : 0));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveIndex((index) => (results.length ? (index - 1 + results.length) % results.length : 0));
        } else if (event.key === 'Enter' && results[activeIndex]) {
            event.preventDefault();
            go(results[activeIndex].href);
        }
    };

    return (
        <div className={cx('searchBackdrop')} role="presentation" onMouseDown={onClose}>
            <section
                className={cx('searchDialog')}
                role="dialog"
                aria-modal="true"
                aria-label={t('shell.quickSearch', 'Quick navigation')}
                onMouseDown={(event) => event.stopPropagation()}
                onKeyDown={onKeyDown}
            >
                <div className={cx('searchInputWrap')}>
                    <i className="fas fa-magnifying-glass" aria-hidden="true" />
                    <input
                        ref={inputRef}
                        type="search"
                        value={query}
                        onChange={(event) => onQueryChange(event.target.value)}
                        placeholder={t('shell.searchPlaceholder', 'Search pages, people, payroll...')}
                        aria-label={t('shell.searchPagesAria', 'Search pages')}
                        aria-controls="quick-search-results"
                        role="combobox"
                        aria-expanded="true"
                        aria-activedescendant={results[activeIndex] ? `quick-search-${activeIndex}` : undefined}
                        autoComplete="off"
                    />
                    <button type="button" className={cx('searchClose')} onClick={onClose} aria-label={t('shell.closeSearch', 'Close search')}>
                        <i className="fas fa-xmark" aria-hidden="true" />
                    </button>
                </div>

                <ul className={cx('searchResults')} id="quick-search-results" role="listbox" aria-label={t('shell.searchResults', 'Search results')}>
                    {results.length === 0 && <li className={cx('searchEmpty')}>{t('shell.noMatches', 'No matching screens')}</li>}
                    {results.map((item, index) => (
                        <li key={`${item.href}-${item.label}`}>
                            <button
                                type="button"
                                id={`quick-search-${index}`}
                                role="option"
                                aria-selected={index === activeIndex}
                                className={cx('searchResult', { active: index === activeIndex })}
                                onMouseEnter={() => setActiveIndex(index)}
                                onClick={() => go(item.href)}
                            >
                                <i className={item.icon || 'fas fa-circle-dot'} aria-hidden="true" />
                                <span className={cx('searchResultText')}>
                                    <strong>{t(`nav.${item.label}`, item.label)}</strong>
                                    <small>{t(`nav.${item.group}`, item.group)}</small>
                                </span>
                                <i className="fas fa-arrow-right-long" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>

                <footer className={cx('searchFooter')}>
                    <span>{t('shell.hintNavigate', 'Up / Down to navigate')}</span>
                    <span>{t('shell.hintOpen', 'Enter to open')}</span>
                    <span>{t('shell.hintClose', 'Esc to close')}</span>
                </footer>
            </section>
        </div>
    );
}

/* ----------------------------------------------------------- app shell ---- */

/**
 * The application shell: sidebar + topbar + scrollable main region.
 *
 * Layout contract — the sidebar width is published as the `--sidebar-current`
 * custom property on this element from the same value that drives the sidebar
 * width, so the content offset can never drift out of sync again (the previous
 * hardcoded 268px/76px pairs did exactly that).
 */
export default function AppShell({ children }) {
    const { state } = useAuth();
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();

    // 1024px is the canonical "compact" breakpoint from the design system.
    const isMobile = useMediaQuery('(max-width: 1024px)');
    const [collapsed, setCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [expanded, setExpanded] = useState(null);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const currentPath = location.pathname;
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);

    // Hiding a sidebar row is not enough — the same route must not be reachable
    // by typing its URL. Only paths that map to a gated module are affected;
    // Dashboard, account pages and unknown URLs keep their existing behaviour.
    useEffect(() => {
        if (!state.isAuthenticated || canAccessRoute(currentPath, permissions)) return;
        toast.warning(t('shell.accessDenied', 'You do not have access to that screen.'));
        navigate(routesConfig.dashboard, { replace: true });
    }, [currentPath, navigate, permissions, state.isAuthenticated, t]);

    // Leaving the mobile breakpoint must never leave a hidden drawer behind.
    useEffect(() => {
        if (!isMobile) setDrawerOpen(false);
    }, [isMobile]);

    // The collapse button lives in the sidebar header, which disappears in the
    // icon rail — hand the focus over to the topbar toggle so keyboard users
    // never lose their place.
    useEffect(() => {
        if (!collapsed || isMobile) return;
        const active = document.activeElement;
        const toggle = document.getElementById('app-sidebar-toggle');
        if (toggle && active?.closest?.('#app-sidebar')) toggle.focus();
    }, [collapsed, isMobile]);

    // Close the drawer and any open submenu on navigation.
    useEffect(() => {
        setDrawerOpen(false);
    }, [currentPath]);

    // Auto-expand the submenu that contains the current route, on desktop and
    // in the mobile drawer alike. Uses a plain prefix check — NOT the
    // longest-match `isItemActive` — so the parent group expands even when a
    // child is the single active row.
    useEffect(() => {
        const match = NAVIGATION_GROUPS.flatMap((group) => group.items).find(
            (item) => item.children?.length && (currentPath === item.href || currentPath.startsWith(`${item.href}/`)),
        );
        setExpanded(match ? match.href : null);
    }, [currentPath]);

    // Global shortcut: Ctrl/Cmd + K opens the palette. Escape closes the
    // mobile drawer as well.
    useEffect(() => {
        const onKeyDown = (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setSearchOpen(true);
            }
            if (event.key === 'Escape') {
                setSearchOpen(false);
                if (isMobile) setDrawerOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isMobile]);

    useScrollLock(isMobile && drawerOpen);
    useAnnouncement(isMobile && drawerOpen ? t('shell.navigationOpened', 'Navigation opened') : '');

    // On the collapsed rail a group cannot show its inline submenu, so the
    // first click expands the sidebar and opens that group instead of doing
    // nothing (the old behaviour was a dead control).
    const toggleGroup = useCallback(
        (href) => {
            if (collapsed && !isMobile) {
                setCollapsed(false);
                setExpanded(href);
                return;
            }
            setExpanded((current) => (current === href ? null : href));
        },
        [collapsed, isMobile],
    );
    const closeSearch = useCallback(() => {
        setSearchOpen(false);
        setSearchQuery('');
    }, []);

    const shellClass = cx('shell', { collapsed: !isMobile && collapsed, 'drawer-open': isMobile && drawerOpen });
    const sidebarOffset = isMobile ? '0px' : collapsed ? 'var(--hrm-sidebar-w-collapsed)' : 'var(--hrm-sidebar-w)';

    return (
        <div className={shellClass} style={{ '--sidebar-current': sidebarOffset }}>
            <a className={cx('skipLink')} href="#main-content">
                {t('shell.skipToContent', 'Skip to main content')}
            </a>
            <span id="app-shell-live-region" className={cx('srOnly')} role="status" aria-live="polite" />

            <Sidebar
                collapsed={collapsed}
                isMobile={isMobile}
                open={drawerOpen}
                expanded={expanded}
                currentPath={currentPath}
                permissions={permissions}
                onToggleGroup={toggleGroup}
                onToggleCollapse={() => setCollapsed((value) => !value)}
                onNavigate={() => setDrawerOpen(false)}
                onClose={() => setDrawerOpen(false)}
            />

            <Topbar
                currentPath={currentPath}
                isMobile={isMobile}
                drawerOpen={drawerOpen}
                onToggleDrawer={() => setDrawerOpen((open) => !open)}
                onToggleCollapse={() => setCollapsed((value) => !value)}
                onOpenSearch={() => setSearchOpen(true)}
            />

            <main className={cx('main')} id="main-content" tabIndex={-1}>
                <div className={cx('routeView')} key={currentPath}>
                    {children}
                </div>
            </main>

            <QuickSearch open={searchOpen} query={searchQuery} onQueryChange={setSearchQuery} onClose={closeSearch} />
        </div>
    );
}
