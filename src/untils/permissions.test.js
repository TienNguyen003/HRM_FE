import {
    canonicalPermission,
    getPermissionNames,
    hasAnyPermission,
    hasSuperPermission,
    canTransition,
    nextStatuses,
} from './permissions';

describe('canonical permission matching (no hardcoded role)', () => {
    test('legacy names are canonicalised, ALL is super', () => {
        expect(canonicalPermission('SALA_VIEW')).toBe('PAYROLL_VIEW');
        expect(canonicalPermission('REQ_APPROVALS')).toBe('LEAVE_APPROVE');
        expect(canonicalPermission('ROLE_ADMIN')).toBe('ALL');
        expect(canonicalPermission({ name: 'attd_view' })).toBe('ATT_VIEW');
    });

    test('a user without TASK_VIEW is denied /api/tasks', () => {
        const permissions = [{ name: 'SELF_VIEW' }, { name: 'EMP_VIEW' }];
        expect(hasAnyPermission(permissions, ['TASK_VIEW'])).toBe(false);
        expect(hasAnyPermission(permissions, ['SELF_VIEW'])).toBe(true);
    });

    test('ALL satisfies every permission gate', () => {
        expect(hasSuperPermission([{ name: 'ALL' }])).toBe(true);
        expect(hasAnyPermission([{ name: 'ALL' }], ['TASK_VIEW'])).toBe(true);
        expect(hasAnyPermission(['ROLE_ADMIN'], ['ORG_MANAGE'])).toBe(true);
        expect(getPermissionNames([{ name: 'ALL' }, 'TASK_MANAGE'])).toEqual(['ALL', 'TASK_MANAGE']);
    });
});

describe('state machines (buttons disabled before the 400)', () => {
    test('payroll run: Draft -> Paid invalid, Draft -> Approved valid, same status is no-op', () => {
        expect(canTransition('payrollRun', 'Draft', 'Paid')).toBe(false);
        expect(canTransition('payrollRun', 'Draft', 'Approved')).toBe(true);
        expect(canTransition('payrollRun', 'Paid', 'Approved')).toBe(false);
        expect(canTransition('payrollRun', 'Paid', 'Paid')).toBe(true); // no-op
    });

    test('next statuses match the backend transitions', () => {
        expect(nextStatuses('payrollRun', 'Draft')).toEqual(['Approved', 'Cancelled']);
        expect(nextStatuses('payrollRun', 'Approved')).toEqual(['Paid', 'Cancelled']);
        expect(nextStatuses('leave', 'Pending')).toEqual(['Approved', 'Rejected', 'Cancelled']);
        expect(nextStatuses('leave', 'Approved')).toEqual(['Cancelled']);
        expect(nextStatuses('overtime', 'Pending')).toEqual(['Approved', 'Rejected']);
        expect(nextStatuses('hrRequest', 'In Progress')).toEqual(['Resolved', 'Rejected', 'Closed']);
        expect(nextStatuses('onboarding', 'Pending')).toEqual(['In Progress', 'Completed', 'Cancelled']);
    });
});

describe('Admin role / ALL cannot be assigned by a non-super user', () => {
    test('hasSuperPermission gates the privileged form controls', () => {
        expect(hasSuperPermission(['EMP_VIEW'])).toBe(false);
        expect(hasSuperPermission(['ALL'])).toBe(true);
    });
});
