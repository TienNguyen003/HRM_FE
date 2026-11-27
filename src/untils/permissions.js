/**
 * Permission matching shared by the sidebar, quick-search palette, route gates
 * and page-level UI gating.
 *
 * The BE canonicalises every permission name to `domain-action` before putting
 * it in the JWT scope, while still accepting the legacy ingredient names on
 * input. This module mirrors that catalogue so the FE can:
 *   - compare either shape (objects `{ name }` or plain strings) safely;
 *   - treat ALL as a super permission (never hardcode a role name);
 *   - render role/permission forms from the list returned by GET /api/permission
 *     instead of a hardcoded matrix.
 *
 * `checkRole` / `checkRolePermission` in AuthContext trigger redirects as a side
 * effect, so presentational code must use the pure helpers here instead.
 */

/** The one super permission. No role name is hardcoded anywhere in the FE. */
export const SUPER_PERMISSION = 'ALL';

/**
 * Legacy -> canonical map. Kept in sync with BE `PermissionCatalog`.
 * Unknown names are returned unchanged (BE does the same).
 */
const LEGACY = {
    // Super-admin markers from older tokens.
    ROLE_ADMIN: SUPER_PERMISSION,
    ADMIN: SUPER_PERMISSION,

    // User / permission management.
    PERM_EDIT: 'PERM_MANAGE',
    PERM_DELETE: 'PERM_MANAGE',
    USER_RSPASS: 'USER_EDIT',
    USER_CPASS: 'SELF_UPDATE',

    // Payroll: every legacy salary module folds into two canonical codes.
    ...Object.fromEntries(['SALA', 'SAUP', 'SAFI', 'CATG', 'CALC'].flatMap((prefix) => [
        [`${prefix}_VIEW`, 'PAYROLL_VIEW'],
        [`${prefix}_ADD`, 'PAYROLL_RUN'],
        [`${prefix}_EDIT`, 'PAYROLL_RUN'],
        [`${prefix}_DELETE`, 'PAYROLL_RUN'],
        [`${prefix}_APPROVALS`, 'PAYROLL_RUN'],
    ])),
    PERF_ADD: 'PERF_EDIT',

    // Leave / holidays.
    REQ_VIEW: 'LEAVE_VIEW',
    HIST_VIEW: 'LEAVE_VIEW',
    REQ_ADD: 'LEAVE_CREATE',
    REQ_EDIT: 'LEAVE_CREATE',
    REQ_DELETE: 'LEAVE_CREATE',
    REQ_APPROVALS: 'LEAVE_APPROVE',
    LEAV_VIEW: 'LEAVE_POLICY_VIEW',
    LEAV_ADD: 'LEAVE_POLICY_MANAGE',
    LEAV_EDIT: 'LEAVE_POLICY_MANAGE',
    LEAV_DELETE: 'LEAVE_POLICY_MANAGE',
    HOLI_VIEW: 'LEAVE_POLICY_VIEW',
    HOLI_ADD: 'LEAVE_POLICY_MANAGE',
    HOLI_EDIT: 'LEAVE_POLICY_MANAGE',
    HOLI_DELETE: 'LEAVE_POLICY_MANAGE',

    // Attendance.
    ATTD_VIEW: 'ATT_VIEW',
    ATTD_ADD: 'ATT_MANAGE',
    ATTD_EDIT: 'ATT_MANAGE',
    ATTD_DELETE: 'ATT_MANAGE',

    // Profiles, contracts, banks, org/offices.
    CONT_VIEW: 'EMP_VIEW',
    CONT_ADD: 'EMP_EDIT',
    CONT_EDIT: 'EMP_EDIT',
    CONT_DELETE: 'EMP_EDIT',
    BANK_VIEW: 'EMP_VIEW',
    BANK_ADD: 'EMP_EDIT',
    BANK_EDIT: 'EMP_EDIT',
    BANK_DELETE: 'EMP_EDIT',
    COMP_VIEW: 'ORG_VIEW',
    COMP_ADD: 'ORG_MANAGE',
    COMP_EDIT: 'ORG_MANAGE',
    COMP_DELETE: 'ORG_MANAGE',
    OFF_VIEW: 'ORG_VIEW',
    OFF_ADD: 'ORG_MANAGE',
    OFF_EDIT: 'ORG_MANAGE',
    OFF_DELETE: 'ORG_MANAGE',

    // Advances.
    ADV_ADD: 'ADV_MANAGE',
    ADV_EDIT: 'ADV_MANAGE',
    ADV_DELETE: 'ADV_MANAGE',
    ADV_APPROVALS: 'ADV_MANAGE',
};

/** Canonicalise one permission name (legacy names still accepted). */
export const canonicalPermission = (permission) => {
    if (typeof permission !== 'string' && !(permission && typeof permission.name === 'string')) return '';
    const name = (typeof permission === 'string' ? permission : permission.name).trim();
    if (!name) return '';
    const key = name.toUpperCase();
    return LEGACY[key] || key;
};

const normaliseCode = (permission) => canonicalPermission(permission);

/** Flat uppercase canonical name list for the granted permissions of a user. */
export const getPermissionNames = (permissions) =>
    (Array.isArray(permissions) ? permissions : []).map(normaliseCode).filter(Boolean);

/** True when the user holds the super permission (ALL). */
export const hasSuperPermission = (permissions) => getPermissionNames(permissions).includes(SUPER_PERMISSION);

/**
 * True when the user holds at least one of the required permission codes.
 * An empty / missing requirement means the item is public (every authenticated
 * user can access it). ALL always passes.
 */
export const hasAnyPermission = (permissions, required) => {
    if (!Array.isArray(required) || required.length === 0) return true;
    const granted = getPermissionNames(permissions);
    if (granted.length === 0) return false;
    if (granted.includes(SUPER_PERMISSION)) return true;
    const wanted = required.map(normaliseCode).filter(Boolean);
    return wanted.length === 0 || wanted.some((code) => granted.includes(code));
};

/**
 * Group a raw permission list (from GET /api/permission) by domain for rendering.
 * Entries can be objects `{ name, des }` or plain strings.
 */
export const groupPermissions = (permissions) => {
    const groups = new Map();
    (Array.isArray(permissions) ? permissions : []).forEach((permission) => {
        const name = normaliseCode(permission);
        if (!name || name === SUPER_PERMISSION) return;
        const domain = name.split('_')[0];
        if (!groups.has(domain)) groups.set(domain, []);
        groups.get(domain).push({
            name,
            canonical: name,
            description: (permission && typeof permission === 'object' && permission.des) || '',
        });
    });
    return [...groups.entries()].map(([domain, codes]) => ({
        key: domain.toLowerCase(),
        name: domain,
        codes,
    }));
};

/**
 * State-machine transitions. Mirrors BE `HrmService` so buttons can be disabled
 * before a request is made (the BE still validates and returns 400 on a bad
 * transition — the FE must not rely on disabling alone).
 */
export const TRANSITIONS = {
    leave: {
        Pending: ['Approved', 'Rejected', 'Cancelled'],
        Approved: ['Cancelled'],
        Rejected: [],
        Cancelled: [],
    },
    overtime: {
        Pending: ['Approved', 'Rejected'],
        Approved: [],
        Rejected: [],
    },
    payrollRun: {
        Draft: ['Approved', 'Cancelled'],
        Approved: ['Paid', 'Cancelled'],
        Paid: [],
        Cancelled: [],
    },
    onboarding: {
        Pending: ['In Progress', 'Completed', 'Cancelled'],
        'In Progress': ['Completed', 'Cancelled'],
        Completed: [],
        Cancelled: [],
    },
    task: {
        Pending: ['In Progress', 'Completed', 'Cancelled'],
        'In Progress': ['Completed', 'Cancelled'],
        Completed: [],
        Cancelled: [],
    },
    hrRequest: {
        Open: ['In Progress', 'Resolved', 'Rejected', 'Closed'],
        'In Progress': ['Resolved', 'Rejected', 'Closed'],
        Resolved: [],
        Rejected: [],
        Closed: [],
    },
};

/**
 * True when `from -> to` is a legal transition. Re-posting the same status is a
 * no-op on the BE, so it is treated as allowed here too (but the UI hides it).
 */
export const canTransition = (kind, from, to) => {
    const table = TRANSITIONS[kind];
    if (!table) return true;
    if (!from || from === to) return true;
    return Boolean(table[from]?.includes(to));
};

/** Allowed next statuses for a given current status. */
export const nextStatuses = (kind, from) => TRANSITIONS[kind]?.[from] || [];
