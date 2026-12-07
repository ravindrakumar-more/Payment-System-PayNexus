import type { PayNexusApi } from './apiClient';
import { DUMMY_MODE } from './config';
import { dummyApi } from './dummyApi';
import { realApi } from './realApi';
import type { PaymentMethodType } from './types';

/**
 * Single entry point for every backend call the UI makes.
 *
 * NEXT_PUBLIC_DUMMY_DATA !== 'false' -> lib/dummyApi.ts (in-browser simulation, no backend)
 * NEXT_PUBLIC_DUMMY_DATA === 'false' -> lib/realApi.ts  (Spring Boot backend, JWT bearer)
 *
 * Contract: docs/api/UI_BACKEND_API.md and docs/api/PAYMENT_GATEWAY_API.md (repo root).
 */
export const api: PayNexusApi = DUMMY_MODE ? dummyApi : realApi;

export { DUMMY_MODE } from './config';
export type { PayNexusApi, RegisterInput, AcceptInviteInput } from './apiClient';

export function methodTypeLabel(t: PaymentMethodType): string {
  return t === 'CREDIT_CARD' ? 'Credit Card' : t === 'DEBIT_CARD' ? 'Debit Card' : 'UPI';
}
