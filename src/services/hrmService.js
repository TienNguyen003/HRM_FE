import { mockHrmService } from './mockHrmService';
import { hrmApiService } from './hrmApiService';

const flagFromEnv = (() => {
    try {
        if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_USE_HRM_API === 'true') {
            return true;
        }
    } catch (error) {
        // ignore
    }
    try {
        if (typeof process !== 'undefined' && process.env) {
            if (process.env.REACT_APP_USE_HRM_API === 'true' || process.env.VITE_USE_HRM_API === 'true') {
                return true;
            }
        }
    } catch (error) {
        // ignore
    }
    return false;
})();

const flagFromStorage = typeof localStorage !== 'undefined' && localStorage.getItem('USE_HRM_API') === 'true';

export const USE_HRM_API = flagFromEnv || flagFromStorage;

export const hrmService = USE_HRM_API ? hrmApiService : mockHrmService;

export { mockHrmService, hrmApiService };
