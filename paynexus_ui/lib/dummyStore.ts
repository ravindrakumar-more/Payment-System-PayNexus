import type {
  PaymentInstrument,
  PaymentMethodRequest,
  Transaction,
  User,
} from './types';

const KEY = 'paynexus_db_v1';

export interface DbShape {
  users: User[];
  requests: PaymentMethodRequest[];
  instruments: PaymentInstrument[];
  transactions: Transaction[];
}

/* ------------------------------------------------------------------ */
/* Seed data (used only when the dummy-data flag is ON)                */
/* ------------------------------------------------------------------ */

const now = Date.now();
const iso = (daysAgo: number, h = 10) =>
  new Date(now - daysAgo * 86400000 + h * 3600000).toISOString();

function seed(): DbShape {
  const users: User[] = [
    {
      id: 'usr_1001',
      fullName: 'Aarav Sharma',
      email: 'aarav@demo.com',
      phone: '+91 98200 11223',
      role: 'USER',
      emailVerified: true,
      createdAt: iso(30),
    },
    {
      id: 'usr_1002',
      fullName: 'Priya Nair',
      email: 'priya@demo.com',
      phone: '+91 99000 55441',
      role: 'USER',
      emailVerified: true,
      createdAt: iso(18),
    },
    {
      id: 'usr_1003',
      fullName: 'Rahul Mehta',
      email: 'rahul@demo.com',
      phone: '+91 98111 77220',
      role: 'USER',
      emailVerified: false,
      verificationToken: 'demo-verify-token-rahul',
      createdAt: iso(2),
    },
    {
      id: 'usr_admin',
      fullName: 'Platform Admin',
      email: 'admin@demo.com',
      phone: '+91 90000 00000',
      role: 'ADMIN',
      emailVerified: true,
      createdAt: iso(60),
    },
  ];

  const requests: PaymentMethodRequest[] = [
    {
      id: 'req_2001',
      userId: 'usr_1001',
      userName: 'Aarav Sharma',
      userEmail: 'aarav@demo.com',
      type: 'CREDIT_CARD',
      cardHolderName: 'Aarav Sharma',
      cardNumber: '4532 8899 1042 4242',
      expiryMonth: '09',
      expiryYear: '2029',
      cvv: '123',
      bankName: 'HDFC Bank',
      dailyLimit: 100000,
      status: 'APPROVED',
      requestedAt: iso(25),
      decidedAt: iso(24),
      decidedBy: 'Platform Admin',
    },
    {
      id: 'req_2002',
      userId: 'usr_1001',
      userName: 'Aarav Sharma',
      userEmail: 'aarav@demo.com',
      type: 'UPI',
      upiId: 'aarav@okhdfc',
      bankName: 'HDFC Bank',
      dailyLimit: 50000,
      status: 'APPROVED',
      requestedAt: iso(20),
      decidedAt: iso(20),
      decidedBy: 'Platform Admin',
    },
    {
      id: 'req_2003',
      userId: 'usr_1002',
      userName: 'Priya Nair',
      userEmail: 'priya@demo.com',
      type: 'DEBIT_CARD',
      cardHolderName: 'Priya Nair',
      cardNumber: '5241 7700 3392 8811',
      expiryMonth: '04',
      expiryYear: '2028',
      cvv: '456',
      bankName: 'ICICI Bank',
      dailyLimit: 75000,
      status: 'PENDING',
      requestedAt: iso(0, 9),
    },
    {
      id: 'req_2004',
      userId: 'usr_1002',
      userName: 'Priya Nair',
      userEmail: 'priya@demo.com',
      type: 'CREDIT_CARD',
      cardHolderName: 'Priya Nair',
      cardNumber: '4024 0011 2233 9012',
      expiryMonth: '12',
      expiryYear: '2027',
      cvv: '789',
      bankName: 'Axis Bank',
      dailyLimit: 150000,
      status: 'REJECTED',
      adminNote: 'Income documents not verifiable.',
      requestedAt: iso(6),
      decidedAt: iso(5),
      decidedBy: 'Platform Admin',
    },
  ];

  const instruments: PaymentInstrument[] = [
    {
      id: 'ins_3001',
      requestId: 'req_2001',
      userId: 'usr_1001',
      type: 'CREDIT_CARD',
      displayLabel: 'Visa •• 4242',
      bankName: 'HDFC Bank',
      dailyLimit: 100000,
      approvedAt: iso(24),
    },
    {
      id: 'ins_3002',
      requestId: 'req_2002',
      userId: 'usr_1001',
      type: 'UPI',
      displayLabel: 'aarav@okhdfc',
      bankName: 'HDFC Bank',
      dailyLimit: 50000,
      approvedAt: iso(20),
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'txn_5001',
      paymentId: 'pay_90001',
      userId: 'usr_1001',
      merchantId: 'mrc_shopkart',
      merchantName: 'ShopKart',
      orderId: 'ORD-88121',
      description: 'Order ORD-88121 — Electronics',
      amount: 2499,
      currency: 'INR',
      instrumentId: 'ins_3001',
      instrumentLabel: 'Visa •• 4242',
      type: 'CREDIT_CARD',
      status: 'SUCCESS',
      createdAt: iso(3, 14),
    },
    {
      id: 'txn_5002',
      paymentId: 'pay_90002',
      userId: 'usr_1001',
      merchantId: 'mrc_shopkart',
      merchantName: 'ShopKart',
      orderId: 'ORD-88134',
      description: 'Order ORD-88134 — Groceries',
      amount: 649,
      currency: 'INR',
      instrumentId: 'ins_3002',
      instrumentLabel: 'aarav@okhdfc',
      type: 'UPI',
      status: 'SUCCESS',
      createdAt: iso(1, 18),
    },
    {
      id: 'txn_5003',
      paymentId: 'pay_90003',
      userId: 'usr_1001',
      merchantId: 'mrc_streamly',
      merchantName: 'Streamly',
      orderId: 'SUB-3391',
      description: 'Streamly Premium annual plan',
      amount: 1499,
      currency: 'INR',
      instrumentId: 'ins_3001',
      instrumentLabel: 'Visa •• 4242',
      type: 'CREDIT_CARD',
      status: 'FAILED',
      failureReason: 'Insufficient card limit',
      createdAt: iso(0, 8),
    },
  ];

  return { users, requests, instruments, transactions };
}

/* ------------------------------------------------------------------ */
/* Storage helpers                                                     */
/* ------------------------------------------------------------------ */

let cache: DbShape | null = null;

function load(): DbShape {
  if (typeof window === 'undefined') return seed();
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      cache = JSON.parse(raw) as DbShape;
      return cache;
    }
  } catch {
    /* corrupted storage — reseed below */
  }
  cache = seed();
  persist();
  return cache;
}

function persist() {
  if (typeof window !== 'undefined' && cache) {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  }
}

function write(next: DbShape) {
  cache = next;
  persist();
}

export const db = {
  read: load,
  write,
  reset() {
    cache = seed();
    persist();
  },
};
