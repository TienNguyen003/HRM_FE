import { toast } from 'react-toastify';
import i18next from 'i18next';

import { canTransition, nextStatuses } from '../../../untils/permissions';

/**
 * Shared workflow helpers for status-transition buttons.
 *
 * The BE validates transitions again and returns 400 with a specific message
 * for an illegal move, so disabling the button is only a UX improvement, not a
 * security boundary. Re-posting the same status is a no-op on the BE; we hide
 * such buttons in the UI.
 */
export const allowedTransitions = (kind, currentStatus) => nextStatuses(kind, currentStatus);

export const isTransitionAllowed = (kind, currentStatus, nextStatus) =>
    Boolean(currentStatus) && currentStatus !== nextStatus && canTransition(kind, currentStatus, nextStatus);

/** Show the BE message for 400 (transition invalid) and permission toasts for 403. */
export const notifyWorkflowError = (error, fallbackKey, t) => {
    // `t` comes from the calling component's namespace; fall back to the
    // generic ui namespace when no translator (or no key) was supplied.
    const translate = (key, defaultValue, useCaller = true) => {
        const result = useCaller && typeof t === 'function' ? t(key, { defaultValue: null }) : i18next.t(key, { ns: 'ui', defaultValue: null });
        return result && result !== key ? result : defaultValue;
    };

    if (Number(error?.status) === 403) {
        toast.error(translate('errors.noPermission', i18next.t('errors.noPermission', { ns: 'ui' })));
        return;
    }
    if (Number(error?.status) === 400) {
        const defaultMessage = i18next.t('errors.transitionFailed', { ns: 'ui' });
        toast.error(error?.message || (fallbackKey ? translate(fallbackKey, defaultMessage) : defaultMessage));
        return;
    }
    const defaultMessage = i18next.t('errors.updateFailed', { ns: 'ui' });
    toast.error(fallbackKey ? translate(fallbackKey, defaultMessage) : defaultMessage);
};
