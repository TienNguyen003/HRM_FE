import { toast } from 'react-toastify';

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
    if (Number(error?.status) === 403) {
        toast.error('Bạn không có quyền');
        return;
    }
    if (Number(error?.status) === 400) {
        toast.error(error?.message || t?.(fallbackKey, 'Không thể chuyển trạng thái.'));
        return;
    }
    toast.error(t?.(fallbackKey, 'Cập nhật thất bại.'));
};
