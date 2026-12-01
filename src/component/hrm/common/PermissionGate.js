import React from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../../untils/AuthContext';
import { ErrorState } from './ui';

/**
 * Renders `children` only when the signed-in account holds at least one of the
 * required canonical permissions. ALL (super) always passes.
 *
 * This is a UI-level guard: the BE still enforces the same permission on every
 * endpoint and returns 403. Use it for screens whose whole purpose is gated
 * (Tasks, Documents, Reports) so a user without the permission never even sees
 * an empty/error state or an action button.
 */
export default function PermissionGate({ permissions: required, children, fallback }) {
    const { hasPermission, state } = useAuth();
    const { t } = useTranslation('ui');

    if (!state.isAuthenticated || !hasPermission(required)) {
        return fallback || (
            <ErrorState
                title={t('errors.noPermissionTitle')}
                description={t('errors.noPermission')}
            />
        );
    }
    return children;
}
