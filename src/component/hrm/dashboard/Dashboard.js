import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import AdminDashboard from './AdminDashboard';
import EmployeeDashboard from './EmployeeDashboard';
import ManagerDashboard from './ManagerDashboard';
import SubAdminDashboard from './SubAdminDashboard';
import { getRoleProfile } from './roleProfile';

/**
 * Role-aware dashboard entry point.
 *
 * The application used to render one generic admin screen to every account.
 * The four variants below reuse the same dashboard data layer but tailor the
 * layout, metrics and shortcuts to what the signed-in account can actually do.
 *
 * `checkRolePermission` compares against permission OBJECTS (`{ name }`), while
 * `getRoleProfile` classifies the flat permission NAME list, so the names are
 * normalised here once instead of inside every variant.
 */
const normalisePermissions = (permissions) => {
    if (!Array.isArray(permissions)) return [];
    return permissions
        .map((permission) => (typeof permission === 'string' ? permission : permission?.name))
        .filter(Boolean);
};

export default function Dashboard() {
    const { t } = useTranslation(['dashboard', 'translation']);
    const { state } = useAuth();

    const profile = useMemo(
        () => getRoleProfile(normalisePermissions(state.account?.role?.permissions)),
        [state.account?.role?.permissions],
    );

    switch (profile) {
        case 'admin':
            return <AdminDashboard />;
        case 'manager':
            return <ManagerDashboard />;
        case 'subadmin':
            return <SubAdminDashboard />;
        case 'employee':
        default:
            return <EmployeeDashboard />;
    }
}
