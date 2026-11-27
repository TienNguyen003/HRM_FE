/**
 * Derives a high-level experience profile from the dynamic permission set.
 *
 * Roles are created and managed by admins, so the FE must not depend on a
 * hard-coded role name list. Instead we classify the experience from the
 * permissions that the backend grants to the signed-in account.
 *
 * The ladders follow the permission matrix in `docs/BE_FEATURE_PROMPT.md`
 * (SELF_* to employee, TEAM_* / LEAVE_APPROVE to manager, EMP / ATT / LEAVE / REC / ORG
 * read scopes to sub-admin, USER_* / PERM_* to admin), while also accepting the
 * legacy ingredient permission names still used by the existing screens.
 */

const ADMIN_PERMISSIONS = [
    'PERM_ADD',
    'PERM_VIEW',
    'USER_ADD',
    'USER_EDIT',
    'USER_DELETE',
];

const SUBADMIN_PERMISSIONS = [
    'EMP_VIEW',
    'USER_VIEW',
    'ATT_VIEW',
    'ATTD_VIEW',
    'LEAVE_VIEW',
    'REQ_VIEW',
    'REC_VIEW',
    'PERF_VIEW',
    'ORG_VIEW',
    'COMP_VIEW',
    'OFF_VIEW',
];

const MANAGER_PERMISSIONS = [
    'TEAM_VIEW',
    'LEAVE_APPROVE',
    'REQ_APPROVALS',
    'ADV_APPROVALS',
    'PERF_ADD',
    'REC_EDIT',
];

const hasAny = (permissions, candidates) => {
    if (!Array.isArray(permissions)) return false;
    // ALL is the super permission: never hardcode a role name, and always give
    // a super user the broadest experience.
    const names = permissions.map((permission) =>
        typeof permission === 'string' ? permission : permission?.name,
    );
    if (names.includes('ALL')) return true;
    return candidates.some((permission) => names.includes(permission));
};

export const getRoleProfile = (permissions = []) => {
    // Broadest scope first: access-control or people management.
    if (hasAny(permissions, ADMIN_PERMISSIONS)) return 'admin';

    // Read/manage scopes across HR modules.
    if (hasAny(permissions, SUBADMIN_PERMISSIONS)) return 'subadmin';

    // Team-level visibility or approval rights.
    if (hasAny(permissions, MANAGER_PERMISSIONS)) return 'manager';

    return 'employee';
};

export const isEmployeeExperience = (permissions = []) => getRoleProfile(permissions) === 'employee';

export const EXPERIENCE_LABEL = {
    admin: 'Administrator',
    subadmin: 'Operations',
    manager: 'Team lead',
    employee: 'Employee',
};
