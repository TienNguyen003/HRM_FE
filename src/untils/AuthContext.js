import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { introspect, getMyInfo } from '../component/globalstyle/checkToken';
import { toast } from 'react-toastify';
import Load from '../component/globalstyle/Loading/load';
import { WebSocketService } from './WebSocketService';
import { getPermissionNames, hasAnyPermission, hasSuperPermission, SUPER_PERMISSION } from './permissions';
import {
    apiFetch,
    apiUrl,
    clearToken,
    getToken,
    refreshToken,
    setToken,
    setRefreshToken,
    DEFAULT_MESSAGES,
} from '../services/apiClient';

export const AuthContext = createContext();

const authReducer = (state, action) => {
    switch (action.type) {
        case 'LOGIN':
            return { ...state, user: action.payload, isAuthenticated: true };
        case 'LOGOUT':
            return { ...state, user: null, isAuthenticated: false, account: null, permissionCatalog: [] };
        case 'SET_ACCOUNT':
            return { ...state, account: action.payload };
        case 'REFRESH_TOKEN':
            return { ...state, user: action.payload, isAuthenticated: true };
        case 'SET_PERMISSION_CATALOG':
            return { ...state, permissionCatalog: action.payload };
        case 'SET_LOADING':
            return { ...state, loading: action.payload };
        default:
            return state;
    }
};

export const AuthProvider = ({ children }) => {
    const [state, dispatch] = useReducer(authReducer, {
        user: null,
        isAuthenticated: false,
        account: null,
        permissionCatalog: [],
        loading: true,
    });

    /**
     * Public website pages must stay reachable even when a stale admin token
     * exists in localStorage. Only internal screens are bounced to /login.
     */
    const isPublicWebsitePath = useCallback(() => {
        if (typeof window === 'undefined') return false;
        const path = window.location.pathname;
        return ['/', '/about', '/careers', '/contact'].includes(path)
            || /^\/careers\/[^/]+\/?$/.test(path)
            || /^\/apply\/[^/]+\/?$/.test(path);
    }, []);

    const redirectLogin = useCallback(() => {
        if (isPublicWebsitePath()) return undefined;
        return (window.location.href = '/login');
    }, [isPublicWebsitePath]);

    /** Live permission names of the signed-in account (canonical, ALL-aware). */
    const permissions = useMemo(
        () => getPermissionNames(state.account?.role?.permissions),
        [state.account?.role?.permissions],
    );

    /** Can the current user assign ADMIN role / ALL permission? */
    const canGrantSuper = useCallback(
        () => hasSuperPermission(state.account?.role?.permissions),
        [state.account?.role?.permissions],
    );

    const login = async (user) => {
        setToken(user.token);
        if (user.refreshToken) setRefreshToken(user.refreshToken);
        dispatch({ type: 'LOGIN', payload: user.token });
        await getInfo(user.token);
        window.location.href = '/dashboard';
    };

    const logout = useCallback(() => {
        clearToken();
        dispatch({ type: 'LOGOUT' });
        if (isPublicWebsitePath()) {
            // Public visitors never see the admin loading gate or a redirect.
            dispatch({ type: 'SET_LOADING', payload: false });
            return;
        }
        dispatch({ type: 'SET_LOADING', payload: true });
        redirectLogin();
    }, [isPublicWebsitePath, redirectLogin]);

    const refresh = async () => {
        try {
            const newToken = await refreshToken();
            if (!newToken) {
                logout();
                return;
            }
            dispatch({ type: 'REFRESH_TOKEN', payload: newToken });
            await getInfo(newToken);
        } catch {
            logout();
        }
    };

    /**
     * Load the permission catalogue from GET /api/permission. It is the single
     * source of truth for rendering the role/permission form. A 403 here simply
     * means the current account cannot administer permissions — never a crash.
     */
    const loadPermissionCatalog = useCallback(async (token) => {
        try {
            const list = await apiFetch(apiUrl('permission'), {}, { toast: false });
            dispatch({ type: 'SET_PERMISSION_CATALOG', payload: Array.isArray(list) ? list : [] });
        } catch {
            dispatch({ type: 'SET_PERMISSION_CATALOG', payload: [] });
        }
    }, []);

    const getInfo = async (token) => {
        try {
            const getAcc = await getMyInfo(token);
            if (getAcc?.status === 0) {
                toast.error('Your account has been locked. Please contact support.');
                logout();
                dispatch({ type: 'SET_LOADING', payload: true });
                return;
            }
            dispatch({ type: 'SET_ACCOUNT', payload: getAcc });
            await loadPermissionCatalog(token);
        } catch (error) {
            // 401 on /myInfo means the token was invalidated (e.g. permission or
            // password changed). The central API layer already tried /refresh;
            // if we get here the refresh failed, so go back to login.
            if (Number(error?.status) === 401) logout();
            else console.error('Error fetching account info:', error);
        } finally {
            dispatch({ type: 'SET_LOADING', payload: false });
        }
    };

    /**
     * @deprecated Prefer `hasPermission` / `hasAnyPermission` from this context.
     * Kept for legacy ingredient screens that still call it with a permission
     * list and a single permission name. Never redirects on a missing match
     * unless `isCheck` is explicitly true.
     */
    const checkRole = useCallback((token, permission, isCheck) => {
        if (token == null) {
            redirectLogin();
            return false;
        }
        const flag = hasAnyPermission(token, [permission]);
        if (isCheck && !flag) window.location.href = `${window.location.href}/404`;
        return flag;
    }, [redirectLogin]);

    /**
     * @deprecated Prefer `hasPermission`. Legacy helper: returns true when any
     * granted permission matches the requested code(s).
     */
    const checkRolePermission = useCallback((token, permission) => {
        if (token === null) {
            redirectLogin();
            return false;
        }
        if (permission === '' || permission === undefined) return true;
        const required = Array.isArray(permission) ? permission : [permission];
        return hasAnyPermission(token, required);
    }, [redirectLogin]);

    /** Pure permission check used by page-level gating (no redirect side effect). */
    const hasPermission = useCallback(
        (required) => hasAnyPermission(state.account?.role?.permissions, Array.isArray(required) ? required : [required]),
        [state.account?.role?.permissions],
    );

    /**
     * True when the account can only see its own data. Replaces the old
     * hardcoded role-name check (`NHÂN VIÊN`) — permission is the single source
     * of truth, and ALL/super users are never self-scoped.
     */
    const isSelfScoped = useCallback(() => {
        const granted = state.account?.role?.permissions;
        if (hasSuperPermission(granted)) return false;
        const broad = ['EMP_VIEW', 'USER_VIEW', 'LEAVE_VIEW', 'ATT_VIEW', 'PAYROLL_VIEW', 'TASK_VIEW', 'ORG_VIEW'];
        return !hasAnyPermission(granted, broad);
    }, [state.account?.role?.permissions]);

    useEffect(() => {
        const token = getToken();
        const checkLoginStatus = async () => {
            if (token) {
                try {
                    const result = await introspect(token);
                    // Accept both the unwrapped `{ valid }` and a raw
                    // `{ result: { valid } }` envelope defensively.
                    const isValid = result?.valid ?? result?.result?.valid;
                    if (isValid) {
                        dispatch({ type: 'LOGIN', payload: token });
                        await getInfo(token);
                    } else {
                        toast.error(DEFAULT_MESSAGES[401]);
                        logout();
                    }
                } catch (error) {
                    console.error('Lỗi khi kiểm tra token:', error);
                    logout();
                }
            } else {
                dispatch({ type: 'SET_LOADING', payload: false });
            }
        };

        checkLoginStatus();

        // Real-time update channel is only needed for signed-in users. Public
        // website visitors must not open an authenticated WebSocket.
        let cleanup = () => {};
        if (token) {
            const handleWebSocketMessage = async () => {
                const currentToken = getToken();
                if (currentToken) await getInfo(currentToken);
            };
            cleanup = WebSocketService({
                urlWs: 'updateStt',
                callback: handleWebSocketMessage,
            });
        }

        return cleanup;
    }, []);

    if (state.loading) {
        return <Load />;
    }

    return (
        <AuthContext.Provider
            value={{
                state,
                permissions,
                permissionCatalog: state.permissionCatalog || [],
                hasPermission,
                isSelfScoped,
                hasAnyPermission: (required) => hasAnyPermission(state.account?.role?.permissions, required),
                hasSuperPermission: canGrantSuper,
                superPermission: SUPER_PERMISSION,
                login,
                logout,
                redirectLogin,
                refresh,
                checkRole,
                checkRolePermission,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
