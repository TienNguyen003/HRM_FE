import { hrmApiService } from './hrmApiService';

// hrmService always uses the real API service (hrmApiService)
// calling http://localhost:2003/api/hrm
export const hrmService = hrmApiService;

export { hrmApiService };