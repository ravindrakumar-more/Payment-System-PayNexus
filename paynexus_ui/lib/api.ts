import { db } from './dummyStore';
import type {
  PaymentInstrument,
  PaymentMethodRequest,
  PaymentMethodType,
  Transaction,
  User,
} from './types';

/**
 * NEXT_PUBLIC_DUMMY_DATA = 'true'  -> everything runs on seeded in-browser data
 * NEXT_PUBLIC_DUMMY_DATA = 'false' -> every call hits the real Spring Boot
 *                                     UI-backend at NEXT_PUBLIC_API_BASE_URL
 *
 * See docs/UI_BACKEND_API_SPEC.md for the endpoints used here.
 */
export const DUMMY_MODE =
  (process.env.NEXT_PUBLIC_DUMMY_DATA ?? 'true') !== 'false';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? '/api';
const PAYMENT_API_BASE =
  process.env.NEXT_PUBLIC_PAYMENT_API_BASE_URL ?? '/payment-api';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function http<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((data as { message?: string })?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const nowIso = () => new Date().toISOString();

export interface AuthSession {
  user: User;
}

export const api = {
  /* ---------------- Auth ---------------- */

  async register(input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<AuthSession> {
    if (DUMMY_MODE) {
      await delay(700);
      const d = db.read();
      if (d.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
        throw new Error('An account with this email already exists.');
      }
      const token = uid('verify');
      const user: User = {
        id: uid('usr'),
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        role: 'USER',
        emailVerified: false,
        verificationToken: token,
        createdAt: nowIso(),
      };
      db.write({ ...d, users: [...d.users, user] });
      return { user };
    }
    return http<AuthSession>(`${API_BASE}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async login(email: string, password: string): Promise<AuthSession> {
    if (DUMMY_MODE) {
      await delay(600);
      const d = db.read();
      const user = d.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!user) throw new Error('No account found with this email.');
      if (password.length < 4) throw new Error('Incorrect password.');
      return { user };
    }
    return http<AuthSession>(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async verifyEmail(token: string): Promise<{ user: User }> {
    if (DUMMY_MODE) {
      await delay(600);
      const d = db.read();
      const user = d.users.find((u) => u.verificationToken === token);
      if (!user) throw new Error('Invalid or expired verification link.');
      user.emailVerified = true;
      db.write({ ...d, users: d.users });
      return { user };
    }
    return http<{ user: User }>(`${API_BASE}/auth/verify-email?token=${encodeURIComponent(token)}`);
  },

  async resendVerification(email: string): Promise<void> {
    if (DUMMY_MODE) {
      await delay(400);
      return;
    }
    await http(`${API_BASE}/auth/resend-verification`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  /* ---------------- Payment method requests ---------------- */

  async getMyRequests(userId: string): Promise<PaymentMethodRequest[]> {
    if (DUMMY_MODE) {
      await delay(300);
      return db.read().requests.filter((r) => r.userId === userId);
    }
    return http<PaymentMethodRequest[]>(`${API_BASE}/requests?userId=${userId}`);
  },

  async getMyInstruments(userId: string): Promise<PaymentInstrument[]> {
    if (DUMMY_MODE) {
      await delay(300);
      return db.read().instruments.filter((i) => i.userId === userId);
    }
    return http<PaymentInstrument[]>(`${API_BASE}/instruments?userId=${userId}`);
  },

  async createRequest(input: Omit<PaymentMethodRequest, 'id' | 'status' | 'requestedAt'>): Promise<PaymentMethodRequest> {
    if (DUMMY_MODE) {
      await delay(800);
      const d = db.read();
      if (d.requests.some((r) => r.userId === input.userId && r.type === input.type && r.status === 'PENDING')) {
        throw new Error('You already have a pending request for this payment method.');
      }
      const req: PaymentMethodRequest = {
        ...input,
        id: uid('req'),
        status: 'PENDING',
        requestedAt: nowIso(),
      };
      db.write({ ...d, requests: [...d.requests, req] });
      return req;
    }
    return http<PaymentMethodRequest>(`${API_BASE}/requests`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  /* ---------------- Admin ---------------- */

  async getAllRequests(): Promise<PaymentMethodRequest[]> {
    if (DUMMY_MODE) {
      await delay(300);
      return db.read().requests;
    }
    return http<PaymentMethodRequest[]>(`${API_BASE}/admin/requests`);
  },

  async decideRequest(
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    adminName: string,
    adminNote?: string
  ): Promise<PaymentMethodRequest> {
    if (DUMMY_MODE) {
      await delay(700);
      const d = db.read();
      const req = d.requests.find((r) => r.id === requestId);
      if (!req) throw new Error('Request not found.');
      req.status = decision;
      req.adminNote = adminNote;
      req.decidedAt = nowIso();
      req.decidedBy = adminName;

      let instruments = d.instruments;
      if (decision === 'APPROVED') {
        instruments = [
          ...d.instruments.filter((i) => i.requestId !== req.id),
          {
            id: uid('ins'),
            requestId: req.id,
            userId: req.userId,
            type: req.type,
            displayLabel:
              req.type === 'UPI'
                ? req.upiId ?? ''
                : `${(req.cardNumber ?? '').startsWith('5') ? 'Mastercard' : 'Visa'} •• ${(req.cardNumber ?? '').slice(-4)}`,
            bankName: req.bankName,
            dailyLimit: req.dailyLimit,
            approvedAt: nowIso(),
          },
        ];
      } else {
        instruments = d.instruments.filter((i) => i.requestId !== req.id);
      }
      db.write({ ...d, requests: d.requests, instruments });
      return req;
    }
    return http<PaymentMethodRequest>(`${API_BASE}/admin/requests/${requestId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, adminNote, decidedBy: adminName }),
    });
  },

  /* ---------------- Transactions (user view) ---------------- */

  async getMyTransactions(userId: string): Promise<Transaction[]> {
    if (DUMMY_MODE) {
      await delay(300);
      return db.read()
        .transactions.filter((t) => t.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return http<Transaction[]>(`${API_BASE}/transactions?userId=${userId}`);
  },

  /* ---------------- Payment (checkout) ---------------- */

  async getMerchantInstruments(
    userId: string,
    merchantId: string
  ): Promise<PaymentInstrument[]> {
    if (DUMMY_MODE) {
      await delay(350);
      return db.read().instruments.filter((i) => i.userId === userId);
    }
    return http<PaymentInstrument[]>(
      `${PAYMENT_API_BASE}/checkout/instruments?userId=${userId}&merchantId=${merchantId}`
    );
  },

  async pay(input: {
    userId: string;
    merchantId: string;
    merchantName: string;
    orderId: string;
    description: string;
    amount: number;
    instrumentId: string;
  }): Promise<Transaction> {
    if (DUMMY_MODE) {
      await delay(1400);
      const d = db.read();
      const inst = d.instruments.find((i) => i.id === input.instrumentId);
      if (!inst) throw new Error('Selected payment method is no longer available.');
      // Deterministic demo rule: amounts ending in .01 fail, otherwise succeed.
      const failed = input.amount % 100 === 1;
      const txn: Transaction = {
        id: uid('txn'),
        paymentId: uid('pay'),
        userId: input.userId,
        merchantId: input.merchantId,
        merchantName: input.merchantName,
        orderId: input.orderId,
        description: input.description,
        amount: input.amount,
        currency: 'INR',
        instrumentId: inst.id,
        instrumentLabel: inst.displayLabel,
        type: inst.type,
        status: failed ? 'FAILED' : 'SUCCESS',
        failureReason: failed ? 'Payment declined by issuing bank' : undefined,
        createdAt: nowIso(),
      };
      db.write({ ...d, transactions: [txn, ...d.transactions] });
      return txn;
    }
    return http<Transaction>(`${PAYMENT_API_BASE}/payments`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};

export function methodTypeLabel(t: PaymentMethodType): string {
  return t === 'CREDIT_CARD' ? 'Credit Card' : t === 'DEBIT_CARD' ? 'Debit Card' : 'UPI';
}
