import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import routesConfig from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { NAVIGATION_GROUPS, NAVIGATION_ITEMS, isItemActive, resolveBreadcrumbs } from '../navigation';
import styles from './shell.module.scss';

const cx = classNames.bind(styles);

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

/** One sidebar row, optionally with a nested child list. */
function SidebarItem({ item, isActive, isOpen, collapsed, onToggle, onNavigate }) {
    const hasChildren = Boolean(item.children?.length);
    const panelId = `nav-panel-${item.href.replace(/[^a-z0-9]+/gi, '-')}`;

    return (
        <li className={cx('navItem', { active: isActive })}>
            {hasChildren ? (
                <button
                    type="button"
                    className={cx('navLink')}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    title={collapsed ? item.label : undefined}
                    onClick={onToggle}
                >
                    <i className={item.icon} aria-hidden="true" />
                    <span className={cx('navLabel')}>{item.label}</span>
                    <i className={cx('chevron', { open: isOpen })} aria-hidden="true" />
                </button>
            ) : (
                <Link
                    to={item.href}
                    className={cx('navLink')}
                    aria-current={isActive ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    onClick={onNavigate}
                >
                    <i className={item.icon} aria-hidden="true" />
                    <span className={cx('navLabel')}>{item.label}</span>
                </Link>
            )}

            {hasChildren && (
                <ul id={panelId} className={cx('subList', { open: isOpen })} hidden={!isOpen}>
                    {item.children.map((child) => {
                        const childActive = currentChildMatch(child.href, isActive);
                        return (
                            <li key={`${child.href}-${child.label}`}>
                                <Link
                                    to={child.href}
                                    className={cx('subLink', { active: childActive })}
                                    aria-current={childActive ? 'page' : undefined}
                                    onClick={onNavigate}
                                >
                                    {child.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </li>
    );
}

/** A child is active only when it is the current route. */
function currentChildMatch(href, isActive) {
    return isActive && href === window.location.pathname;
}

function Sidebar({ collapsed, isMobile, open, expanded, currentPath, permissions, onToggleGroup, onNavigate, onClose }) {
    const { state, checkRole, checkRolePermission } = useAuth();

    // Permission filtering is identical to the previous implementation —
    // only the presentation (groups, nesting, labels) changed.
    const groups = useMemo(
        () =>
            NAVIGATION_GROUPS.map((group) => ({
                ...group,
                items: group.items
                    .filter((item) => !item.permission || (state.user && checkRolePermission(permissions, item.permission)))
                    .map((item) => ({
                        ...item,
                        children: item.children?.filter((child) => !child.role || checkRole(permissions, child.role, false)),
                    }))
                    .filter((item) => !item.children || item.children.length > 0),
            })).filter((group) => group.items.length > 0),
        [checkRole, checkRolePermission, permissions, state.user],
    );

    return (
        <>
            {isMobile && open && <button type="button" className={cx('scrim')} aria-label="Close navigation" onClick={onClose} />}
            <aside
                id="app-sidebar"
                className={cx('sidebar', { collapsed: !isMobile && collapsed, 'is-mobile': isMobile, open })}
                aria-label="Main navigation"
            >
                <div className={cx('brand')}>
                    <span className={cx('brandMark')} aria-hidden="true">H</span>
                    <span className={cx('brandText')}>
                        <strong>HRM</strong>
                        <small>Human Resources</small>
                    </span>
                </div>

                <nav className={cx('navScroll')} aria-label="Sections">
                    {groups.map((group) => (
                        <div className={cx('group')} key={group.id}>
                            <p className={cx('groupLabel')}>{group.label}</p>
                            <ul className={cx('groupList')}>
                                {group.items.map((item) => (
                                    <SidebarItem
                                        key={item.href}
                                        item={item}
                                        isActive={isItemActive(item.href, currentPath)}
                                        isOpen={expanded === item.href}
                                        collapsed={!isMobile && collapsed}
                                        onToggle={() => onToggleGroup(item.href)}
                                        onNavigate={onNavigate}
                                    />
                                ))}
                            </ul>
                        </div>
                    ))}
                </nav>
            </aside>
        </>
    );
}


/* ------------------------------------------------------------- topbar ---- */

function Topbar({ currentPath, isMobile, drawerOpen, onToggleDrawer, onToggleCollapse, onOpenSearch }) {
    const { state, logout } = useAuth();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [unread, setUnread] = useState(0);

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

    return (
        <header className={cx('topbar')}>
            <div className={cx('topbarLeft')}>
                <button
                    type="button"
                    className={cx('iconButton')}
                    aria-label={isMobile ? (drawerOpen ? 'Close navigation' : 'Open navigation') : 'Toggle sidebar'}
                    aria-expanded={isMobile ? drawerOpen : undefined}
                    aria-controls="app-sidebar"
                    onClick={isMobile ? onToggleDrawer : onToggleCollapse}
                >
                    <i className={cx('bars', { open: drawerOpen || undefined })} aria-hidden="true" />
                </button>

                <nav className={cx('breadcrumb')} aria-label="Breadcrumb">
                    <ol>
                        {crumbs.map((crumb, index) => {
                            const isLast = index === crumbs.length - 1;
                            return (
                                <li key={`${crumb.label}-${index}`}>
                                    {crumb.href && !isLast ? (
                                        <Link to={crumb.href}>{crumb.label}</Link>
                                    ) : (
                                        <span aria-current={isLast ? 'page' : undefined}>{crumb.label}</span>
                                    )}
                                    {!isLast && <i className={cx('crumbSep')} aria-hidden="true" />}
                                </li>
                            );
                        })}
                    </ol>
                </nav>
            </div>

            <div className={cx('topbarRight')}>
                <button type="button" className={cx('searchTrigger')} onClick={onOpenSearch} aria-label="Search the application">
                    <i className="fas fa-magnifying-glass" aria-hidden="true" />
                    <span>Search</span>
                    <kbd>Ctrl K</kbd>
                </button>

                <button
                    type="button"
                    className={cx('iconButton', 'bell')}
                    aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
                    onClick={() => navigate(routesConfig.notifications)}
                >
                    <i className="far fa-bell" aria-hidden="true" />
                    {unread > 0 && <span className={cx('bellBadge')}>{unread > 9 ? '9+' : unread}</span>}
                </button>

                <div className={cx('userMenu')} ref={menuRef}>
                    <button
                        type="button"
                        className={cx('userTrigger')}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        onClick={() => setMenuOpen((open) => !open)}
                    >
                        <span className={cx('userAvatar')} aria-hidden="true">{userInitial}</span>
                        <span className={cx('userText')}>
                            <strong>{userName}</strong>
                            <small>{state.account?.role?.name || ''}</small>
                        </span>
                        <i className={cx('chevron', { open: menuOpen })} aria-hidden="true" />
                    </button>


                    {menuOpen && (
                        <div className={cx('dropdown')} role="menu" aria-label="Account">
                            <div className={cx('dropdownHead')}>
                                <span className={cx('userAvatar', 'lg')} aria-hidden="true">{userInitial}</span>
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
    const { state, checkRole, checkRolePermission } = useAuth();
    const inputRef = useRef(null);
    const [activeIndex, setActiveIndex] = useState(0);

    useScrollLock(open);

    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);

    const items = useMemo(() => {
        if (!state.user) return [];
        return NAVIGATION_ITEMS.filter((item) => !item.role || checkRole(permissions, item.role, false)).filter(
            (item) => !item.permission || checkRolePermission(permissions, item.permission),
        );
    }, [checkRole, checkRolePermission, permissions, state.user]);

    const results = useMemo(() => {
        const term = query.trim().toLowerCase();
        if (!term) return items.slice(0, 8);
        return items.filter((item) => `${item.label} ${item.group}`.toLowerCase().includes(term)).slice(0, 8);
    }, [items, query]);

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
                aria-label="Quick navigation"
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
                        placeholder="Search pages, people, payroll..."
                        aria-label="Search pages"
                        aria-controls="quick-search-results"
                        role="combobox"
                        aria-expanded="true"
                        aria-activedescendant={results[activeIndex] ? `quick-search-${activeIndex}` : undefined}
                        autoComplete="off"
                    />
                    <button type="button" className={cx('searchClose')} onClick={onClose} aria-label="Close search">
                        <i className="fas fa-xmark" aria-hidden="true" />
                    </button>
                </div>

                <ul className={cx('searchResults')} id="quick-search-results" role="listbox" aria-label="Search results">
                    {results.length === 0 && <li className={cx('searchEmpty')}>No matching screens</li>}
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
                                    <strong>{item.label}</strong>
                                    <small>{item.group}</small>
                                </span>
                                <i className="fas fa-arrow-right-long" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>

                <footer className={cx('searchFooter')}>
                    <span>Up / Down to navigate</span>
                    <span>Enter to open</span>
                    <span>Esc to close</span>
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
    const location = useLocation();

    // 1024px is the canonical "compact" breakpoint from the design system.
    const isMobile = useMediaQuery('(max-width: 1024px)');
    const [collapsed, setCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [expanded, setExpanded] = useState(null);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const currentPath = location.pathname;
    const permissions = useMemo(() => state.account?.role?.permissions || [], [state.account?.role?.permissions]);

    // Leaving the mobile breakpoint must never leave a hidden drawer behind.
    useEffect(() => {
        if (!isMobile) setDrawerOpen(false);
    }, [isMobile]);

    // Close the drawer and any open submenu on navigation.
    useEffect(() => {
        setDrawerOpen(false);
    }, [currentPath]);

    // Auto-expand the submenu that contains the current route (desktop only,
    // where submenus are inline rather than pushed by the drawer).
    useEffect(() => {
        if (isMobile) return;
        const match = NAVIGATION_GROUPS.flatMap((group) => group.items).find((item) => item.children?.some((child) => child.href === currentPath));
        setExpanded(match ? match.href : null);
    }, [currentPath, isMobile]);

    // Global shortcut: Ctrl/Cmd + K opens the palette.
    useEffect(() => {
        const onKeyDown = (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setSearchOpen(true);
            }
            if (event.key === 'Escape') setSearchOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    useScrollLock(isMobile && drawerOpen);
    useAnnouncement(isMobile && drawerOpen ? 'Navigation opened' : '');

    const toggleGroup = useCallback((href) => setExpanded((current) => (current === href ? null : href)), []);
    const closeSearch = useCallback(() => {
        setSearchOpen(false);
        setSearchQuery('');
    }, []);

    const shellClass = cx('shell', { collapsed: !isMobile && collapsed, 'drawer-open': isMobile && drawerOpen });
    const sidebarOffset = isMobile ? '0px' : collapsed ? 'var(--hrm-sidebar-w-collapsed)' : 'var(--hrm-sidebar-w)';

    return (
        <div className={shellClass} style={{ '--sidebar-current': sidebarOffset }}>
            <span id="app-shell-live-region" className={cx('srOnly')} role="status" aria-live="polite" />

            <Sidebar
                collapsed={collapsed}
                isMobile={isMobile}
                open={drawerOpen}
                expanded={expanded}
                currentPath={currentPath}
                permissions={permissions}
                onToggleGroup={toggleGroup}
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

            <main className={cx('main')} id="main-content">
                {children}
            </main>

            <QuickSearch open={searchOpen} query={searchQuery} onQueryChange={setSearchQuery} onClose={closeSearch} />
        </div>
    );
}

