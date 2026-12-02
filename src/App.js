import classNames from 'classnames/bind';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import '../src/config/config_translation.js';
import styles from './App.module.scss';
import NotFound from './component/layout/404/404.js';
import ErrorBoundary from './component/layout/ErrorBoundary';
import RequireAuth from './component/layout/RequireAuth';
import AppShell from './component/layout/shell/Shell';
import { publicRoutes } from '../src/routes/routes';
import PublicShell from './component/public/PublicShell';
import HomePage from './component/public/HomePage';
import AboutPage from './component/public/AboutPage';
import CareersPage from './component/public/CareersPage';
import JobDetailPage from './component/public/JobDetailPage';
import ApplyPage from './component/public/ApplyPage';
import ContactPage from './component/public/ContactPage';
import { getToken, refreshToken } from './services/apiClient.js';
import { AuthProvider } from './untils/AuthContext.js';

const cx = classNames.bind(styles);

/** Routes rendered without the application shell (login only). */
const SHELL_EXCLUDED_PATHS = ['/login'];

/**
 * Public website routes. Kept as the single shared definition so App.js and
 * AuthContext no longer need to maintain a second, drift-prone copy.
 */
export const WEBSITE_ROUTES = [
    { path: '/', component: HomePage },
    { path: '/about', component: AboutPage },
    { path: '/careers', component: CareersPage },
    { path: '/careers/:slug', component: JobDetailPage },
    { path: '/apply/:slug', component: ApplyPage },
    { path: '/contact', component: ContactPage },
];

/** Milliseconds of continuous user inactivity before the token is refreshed. */
const TOKEN_REFRESH_THRESHOLD_MS = 5 * 60 * 1000;

const matchesRoute = (pathname, route) => {
    const pattern = `^${route.path.replace(/:[^/]+/g, '[^/]+')}/?$`;
    return new RegExp(pattern).test(pathname);
};

/** True when the path belongs to the public marketing website. */
export function isWebsiteRoute(pathname) {
    return WEBSITE_ROUTES.some((route) => matchesRoute(pathname, route));
}

/** True when the internal application shell (sidebar/topbar) should render. */
function isShellRoute(pathname) {
    if (SHELL_EXCLUDED_PATHS.includes(pathname)) return false;
    if (isWebsiteRoute(pathname)) return false;
    return publicRoutes.some((route) => matchesRoute(pathname, route));
}

function App() {
    // `pathname` is tracked from history rather than read once, so the shell
    // re-evaluates on client-side navigation instead of only on full reloads.
    const [pathname, setPathname] = useState(() => window.location.pathname);

    useEffect(() => {
        const syncPath = () => setPathname(window.location.pathname);
        // react-router patches the history API, so a wrapped `pushState` plus
        // `popstate` together cover every navigation path.
        const originalPushState = window.history.pushState;
        window.history.pushState = function patchedPushState(...args) {
            const result = originalPushState.apply(this, args);
            syncPath();
            return result;
        };
        window.addEventListener('popstate', syncPath);
        return () => {
            window.history.pushState = originalPushState;
            window.removeEventListener('popstate', syncPath);
        };
    }, []);

    useTokenRefresh(Boolean(getToken()));

    return (
        <ErrorBoundary>
            <AuthProvider>
                <BrowserRouter>
                    <AppContent showShell={isShellRoute(pathname)} showWebsite={isWebsiteRoute(pathname)} />
                </BrowserRouter>
            </AuthProvider>
        </ErrorBoundary>
    );
}

function AppContent({ showShell, showWebsite }) {
    const pageRoutes = publicRoutes.map((item) => <Route key={item.path} path={item.path} element={<item.component />} />);
    const notFound = <Route path="*" element={<NotFound />} />;

    return (
        <div className={cx('appRoot')}>
            {showWebsite ? (
                <PublicShell>
                    <Routes>
                        {WEBSITE_ROUTES.map((item) => <Route key={item.path} path={item.path} element={<item.component />} />)}
                        {notFound}
                    </Routes>
                </PublicShell>
            ) : showShell ? (
                // Guard before mounting any internal page so no protected API
                // call is fired for anonymous visitors.
                <RequireAuth>
                    <AppShell>
                        <Routes>
                            {pageRoutes}
                            {notFound}
                        </Routes>
                    </AppShell>
                </RequireAuth>
            ) : (
                <Routes>
                    {pageRoutes}
                    {notFound}
                </Routes>
            )}

            <ToastContainer
                position="top-right"
                autoClose={3500}
                newestOnTop
                closeOnClick
                pauseOnFocusLoss
                draggable
                theme="light"
                aria-label="HRM notifications"
            />
        </div>
    );
}

/**
 * Silent token refresh driven by real user activity.
 *
 * Uses the single central refresh entry point (`refreshToken` from apiClient),
 * so 401 refresh, manual refresh and this idle refresh all share one
 * single-flight implementation and one token-rotation path.
 *
 * BUG FIXED: the previous implementation called
 *   `setTimeout(fn, jwt.exp - 300)`
 * where `exp` is an absolute epoch in SECONDS. That overflowed `setTimeout`'s
 * 32-bit delay, so it fired almost immediately and produced a refresh loop.
 * Now at most one refresh per inactivity threshold, never on the login screen.
 */
function useTokenRefresh(enabled) {
    const lastActivityRef = useRef(Date.now());
    const refreshingRef = useRef(false);

    const refresh = useCallback(async () => {
        if (refreshingRef.current || !getToken()) return;
        refreshingRef.current = true;
        try {
            await refreshToken();
        } catch (error) {
            // A failed refresh must never break the UI; the next API call will
            // be rejected and the central layer will send the user to login.
            // eslint-disable-next-line no-console
            console.error('Token refresh failed:', error?.message);
        } finally {
            refreshingRef.current = false;
        }
    }, []);

    useEffect(() => {
        if (!enabled) return undefined;

        const markActive = () => {
            lastActivityRef.current = Date.now();
        };

        const events = ['mousemove', 'keydown', 'scroll', 'click', 'touchstart'];
        events.forEach((event) => document.addEventListener(event, markActive, { passive: true }));

        // A single low-frequency poll avoids scheduling a timer per interaction.
        const interval = setInterval(() => {
            if (document.hidden) return;
            if (Date.now() - lastActivityRef.current < TOKEN_REFRESH_THRESHOLD_MS) return;
            lastActivityRef.current = Date.now();
            if (window.location.pathname !== '/login') refresh();
        }, 30 * 1000);

        return () => {
            events.forEach((event) => document.removeEventListener(event, markActive));
            clearInterval(interval);
        };
    }, [enabled, refresh]);
}

export default App;
