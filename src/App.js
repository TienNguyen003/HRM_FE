import classNames from 'classnames/bind';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { registerLicense } from '@syncfusion/ej2-base';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import '../src/config/config_translation.js';
import styles from './App.module.scss';
import NotFound from './component/layout/404/404.js';
import ErrorBoundary from './component/layout/ErrorBoundary';
import AppShell from './component/layout/shell/Shell';
import { publicRoutes } from '../src/routes/routes';
import PublicShell from './component/public/PublicShell';
import HomePage from './component/public/HomePage';
import AboutPage from './component/public/AboutPage';
import CareersPage from './component/public/CareersPage';
import JobDetailPage from './component/public/JobDetailPage';
import ApplyPage from './component/public/ApplyPage';
import ContactPage from './component/public/ContactPage';
import { apiFetch, apiUrl, getToken, setToken } from './services/apiClient.js';
import { AuthProvider } from './untils/AuthContext.js';

import '../node_modules/@syncfusion/ej2-base/styles/material.css';
import '../node_modules/@syncfusion/ej2-buttons/styles/material.css';
import '../node_modules/@syncfusion/ej2-calendars/styles/material.css';
import '../node_modules/@syncfusion/ej2-dropdowns/styles/material.css';
import '../node_modules/@syncfusion/ej2-inputs/styles/material.css';
import '../node_modules/@syncfusion/ej2-navigations/styles/material.css';
import '../node_modules/@syncfusion/ej2-popups/styles/material.css';
import '../node_modules/@syncfusion/ej2-react-schedule/styles/material.css';

const cx = classNames.bind(styles);

registerLicense('Ngo9BigBOggjHTQxAR8/V1NDaF5cWGtCf1FpRmJGdld5fUVHYVZUTXxaS00DNHVRdkdnWH5edHZVQmVZUEZ0V0U=');

/** Routes rendered without the application shell (login and public website). */
const SHELL_EXCLUDED_PATHS = ['/login'];

/** Public website routes rendered inside their own marketing shell. */
const WEBSITE_ROUTES = [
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
function isWebsiteRoute(pathname) {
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
                <AppShell>
                    <Routes>
                        {pageRoutes}
                        {notFound}
                    </Routes>
                </AppShell>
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
 * BUG FIXED: the previous implementation called
 *   `setTimeout(fn, jwt.exp - 300)`
 * where `exp` is an absolute epoch in SECONDS. That overflows `setTimeout`'s
 * 32-bit delay, so it fired almost immediately, re-registered listeners on
 * every interaction, and ended with `setUserActive(false)` inside
 * `refreshToken` — producing an unbounded refresh loop.
 *
 * Behaviour preserved: the token is still refreshed after a period of
 * inactivity, but at most once per threshold and never on the login screen.
 */
function useTokenRefresh(enabled) {
    const lastActivityRef = useRef(Date.now());
    const refreshingRef = useRef(false);

    const refresh = useCallback(async () => {
        const token = getToken();
        if (!token || refreshingRef.current) return;
        refreshingRef.current = true;
        try {
            const result = await apiFetch(apiUrl('auth/refresh'), {
                method: 'POST',
                body: JSON.stringify({ token }),
            }, { retryOn401: false, toast: false });
            if (result?.token) setToken(result.token);
        } catch (error) {
            // A failed refresh must never break the UI; the next API call will
            // be rejected and the central layer will send the user to login.
            console.error('Token refresh failed:', error.message);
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