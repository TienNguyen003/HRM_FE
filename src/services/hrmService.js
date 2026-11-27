import { hrmApiService, isFormulaNotExistedError, PAYROLL_PAGE_SIZE, SALARY_PAGE_SIZE } from './hrmApiService';

// hrmService always uses the real API service (hrmApiService).
// Generic HRM resources live under /api/hrm; salary resources under /api.
export const hrmService = hrmApiService;

export { hrmApiService, isFormulaNotExistedError, PAYROLL_PAGE_SIZE, SALARY_PAGE_SIZE };