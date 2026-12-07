import type { PayNexusApi } from './apiClient';
import { API_BASE, PAYMENT_API_BASE } from './config';
import { ApiError } from './errors';
import { getAccessToken, handleUnauthorized } from './session';
import type {
  AdminInvite,
  AdminInvitePreview,
  AuthSession,
  DemoOrder,
  DemoProduct,
  DemoVerifyResult,
  FundRequest,
  HostedInstruments,
  HostedPayResult,
  HostedSession,
  LedgerEntry,
  Merchant,
  MerchantKeys,
  PaymentInstrument,
  PaymentMethodRequest,
  Transaction,
  User,
  Wallet,
} from './types';

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface CallOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Send the bearer token and treat 401 as "session expired". Default true. */
  auth?: boolean;
}

interface ErrorBody {
  message?: string;
  code?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

async function call<T>(base: string, path: string, opts: CallOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = opts;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, `Cannot reach the PayNexus API at ${base}. Is the backend running?`);
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const err = (data ?? {}) as ErrorBody;
    if (res.status === 401 && auth) handleUnauthorized();
    let message = err.message ?? err.error ?? `Request failed (${res.status})`;
    const fieldEntries = err.fieldErrors ? Object.entries(err.fieldErrors) : [];
    if (fieldEntries.length > 0) {
      message = `${message} ${fieldEntries.map(([f, m]) => `${f}: ${m}`).join('; ')}`;
    }
    throw new ApiError(res.status, message, err.code, err.fieldErrors);
  }
  return data as T;
}

const platform = <T>(path: string, opts?: CallOptions) => call<T>(API_BASE, path, opts);
const gateway = <T>(path: string, opts?: CallOptions) => call<T>(PAYMENT_API_BASE, path, opts);
const enc = encodeURIComponent;
const statusQuery = (status?: string) => (status ? `?status=${enc(status)}` : '');

export const realApi: PayNexusApi = {
  /* Auth */
  register: (input) => platform<AuthSession>('/auth/register', { method: 'POST', body: input, auth: false }),
  login: (email, password) =>
    platform<AuthSession>('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  verifyEmail: (token) =>
    platform<{ user: User; emailVerified: boolean }>(`/auth/verify-email?token=${enc(token)}`, { auth: false }),
  resendVerification: (email) =>
    platform<void>('/auth/resend-verification', { method: 'POST', body: { email }, auth: false }),
  me: () => platform<User>('/auth/me'),

  /* Requests & instruments */
  getMyRequests: () => platform<PaymentMethodRequest[]>('/requests'),
  createRequest: (input) => platform<PaymentMethodRequest>('/requests', { method: 'POST', body: input }),
  getMyInstruments: () => platform<PaymentInstrument[]>('/instruments'),

  /* Wallet */
  getWallet: () => platform<Wallet>('/wallet'),
  getLedger: () => platform<LedgerEntry[]>('/wallet/ledger'),
  getMyFundRequests: () => platform<FundRequest[]>('/wallet/fund-requests'),
  createFundRequest: (input) => platform<FundRequest>('/wallet/fund-requests', { method: 'POST', body: input }),

  /* Transactions */
  getMyTransactions: () => platform<Transaction[]>('/transactions'),

  /* Merchants */
  getMyMerchants: () => platform<Merchant[]>('/merchants'),
  createMerchant: (input) => platform<Merchant>('/merchants', { method: 'POST', body: input }),
  updateMerchant: (id, input) => platform<Merchant>(`/merchants/${enc(id)}`, { method: 'PATCH', body: input }),
  generateMerchantKeys: (id) => platform<MerchantKeys>(`/merchants/${enc(id)}/keys`, { method: 'POST' }),

  /* Admin */
  getAllRequests: (status) => platform<PaymentMethodRequest[]>(`/admin/requests${statusQuery(status)}`),
  decideRequest: (id, decision, adminNote) =>
    platform<PaymentMethodRequest>(`/admin/requests/${enc(id)}/decision`, {
      method: 'POST',
      body: { decision, adminNote },
    }),
  getAllFundRequests: (status) => platform<FundRequest[]>(`/admin/fund-requests${statusQuery(status)}`),
  decideFundRequest: (id, decision, adminNote) =>
    platform<FundRequest>(`/admin/fund-requests/${enc(id)}/decision`, {
      method: 'POST',
      body: { decision, adminNote },
    }),
  getAllMerchants: (status) => platform<Merchant[]>(`/admin/merchants${statusQuery(status)}`),
  decideMerchant: (id, decision, adminNote) =>
    platform<Merchant>(`/admin/merchants/${enc(id)}/decision`, { method: 'POST', body: { decision, adminNote } }),
  getAllTransactions: () => platform<Transaction[]>('/admin/transactions'),
  getAllUsers: () => platform<User[]>('/admin/users'),
  getAdmins: () => platform<User[]>('/admin/admins'),
  deactivateAdmin: async (userId) => {
    await platform<unknown>(`/admin/admins/${enc(userId)}/deactivate`, { method: 'POST' });
  },
  activateAdmin: async (userId) => {
    await platform<unknown>(`/admin/admins/${enc(userId)}/activate`, { method: 'POST' });
  },
  getInvites: () => platform<AdminInvite[]>('/admin/invites'),
  createInvite: (email) => platform<AdminInvite>('/admin/invites', { method: 'POST', body: { email } }),
  revokeInvite: (id) => platform<void>(`/admin/invites/${enc(id)}`, { method: 'DELETE' }),

  /* Admin invites (public) */
  getAdminInvite: (token) => platform<AdminInvitePreview>(`/admin-invites/${enc(token)}`, { auth: false }),
  acceptAdminInvite: (token, input) =>
    platform<AuthSession>(`/admin-invites/${enc(token)}/accept`, { method: 'POST', body: input, auth: false }),

  /* Demo store */
  getDemoProducts: () => platform<DemoProduct[]>('/demo-store/products'),
  createDemoOrder: (productId) => platform<DemoOrder>('/demo-store/orders', { method: 'POST', body: { productId } }),
  verifyDemoPayment: (input) => platform<DemoVerifyResult>('/demo-store/verify', { method: 'POST', body: input }),

  /* Hosted checkout */
  getHostedSession: (id) => gateway<HostedSession>(`/hosted/sessions/${enc(id)}`, { auth: false }),
  getHostedInstruments: () => gateway<HostedInstruments>('/hosted/instruments'),
  payHostedSession: (id, instrumentId) =>
    gateway<HostedPayResult>(`/hosted/sessions/${enc(id)}/pay`, { method: 'POST', body: { instrumentId } }),
  returnToMerchant: (id, status) =>
    gateway<{ redirectUrl: string }>(`/hosted/sessions/${enc(id)}/return`, { method: 'POST', body: { status } }),
};
