import { ADMIN_INVITE_TTL_MS, DEMO_PASSWORD, WALLET_INITIAL_CREDIT } from './config';
import type {
  AdminInvite,
  CheckoutSessionStatus,
  DemoProduct,
  FundRequest,
  LedgerEntry,
  Merchant,
  PaymentInstrument,
  PaymentMethodRequest,
  Transaction,
  User,
  Wallet,
} from './types';

/**
 * In-browser "database" used when NEXT_PUBLIC_DUMMY_DATA is not 'false'.
 * Bump KEY whenever the shape or seeds change so old browsers reseed.
 */
const KEY = 'paynexus_db_v2';

/* ---------------- Internal (server-side-only) record shapes ---------------- */

export interface DbUser extends User {
  /** Plain text — this is a browser-only simulation, never do this for real. */
  password: string;
  verificationToken?: string;
}

export interface DbLedgerEntry extends LedgerEntry {
  userId: string;
}

export interface DbMerchant extends Merchant {
  apiSecret?: string;
  webhookSecret?: string;
}

export interface DbInvite extends AdminInvite {
  token: string;
}

export interface DbCheckoutSession {
  id: string;
  merchantId: string;
  merchantName: string;
  amount: number;
  currency: 'INR';
  orderId: string;
  description: string;
  status: CheckoutSessionStatus;
  callbackUrl: string;
  paymentId: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface DbShape {
  users: DbUser[];
  requests: PaymentMethodRequest[];
  instruments: PaymentInstrument[];
  wallets: Wallet[];
  ledger: DbLedgerEntry[];
  fundRequests: FundRequest[];
  transactions: Transaction[];
  merchants: DbMerchant[];
  invites: DbInvite[];
  sessions: DbCheckoutSession[];
}

/** Random hex string; used so no key material is hard-coded, even for the in-browser simulation. */
function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** ShopKart — the built-in demo merchant. Keys are generated per browser (dummy mode only). */
export const SHOPKART = {
  id: 'mrc_shopkart',
  name: 'ShopKart',
  apiKey: `pk_test_${randomHex(12)}`,
  apiSecret: `sk_test_${randomHex(20)}`,
  webhookSecret: `whsec_${randomHex(16)}`,
} as const;

export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: 'prd_headphones', name: 'Noise-Cancelling Headphones', price: 4999 },
  { id: 'prd_keyboard', name: 'Mechanical Keyboard', price: 2999 },
  { id: 'prd_groceries', name: 'Grocery Essentials Pack', price: 649 },
  { id: 'prd_streaming', name: 'Streaming Premium (1 year)', price: 1499 },
  { id: 'prd_decline', name: 'Phone Case (decline test)', price: 1001 },
];

/* ------------------------------------------------------------------ */
/* Seed data                                                            */
/* ------------------------------------------------------------------ */

function seed(): DbShape {
  const now = Date.now();
  const iso = (daysAgo: number, h = 10) => new Date(now - daysAgo * 86_400_000 + h * 3_600_000).toISOString();
  const minutesAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  const users: DbUser[] = [
    {
      id: 'usr_demo',
      fullName: 'Aarav Sharma',
      email: 'demo@paynexus.com',
      phone: '+91 98200 11223',
      role: 'USER',
      emailVerified: true,
      active: true,
      password: DEMO_PASSWORD,
      createdAt: iso(30),
    },
    {
      id: 'usr_priya',
      fullName: 'Priya Nair',
      email: 'priya@paynexus.com',
      phone: '+91 99000 55441',
      role: 'USER',
      emailVerified: true,
      active: true,
      password: DEMO_PASSWORD,
      createdAt: iso(18),
    },
    {
      id: 'usr_rahul',
      fullName: 'Rahul Mehta',
      email: 'rahul@paynexus.com',
      phone: '+91 98111 77220',
      role: 'USER',
      emailVerified: false,
      active: true,
      password: DEMO_PASSWORD,
      verificationToken: 'demo-verify-token-rahul',
      createdAt: iso(2),
    },
    {
      id: 'usr_admin',
      fullName: 'Platform Admin',
      email: 'admin@paynexus.com',
      phone: '+91 90000 00000',
      role: 'ADMIN',
      emailVerified: true,
      active: true,
      password: DEMO_PASSWORD,
      createdAt: iso(60),
    },
  ];

  const requests: PaymentMethodRequest[] = [
    {
      id: 'req_2001',
      userId: 'usr_demo',
      userName: 'Aarav Sharma',
      userEmail: 'demo@paynexus.com',
      type: 'CREDIT_CARD',
      cardHolderName: 'Aarav Sharma',
      cardLast4: '4242',
      cardNumberMasked: '4532 **** **** 4242',
      expiryMonth: '09',
      expiryYear: '2029',
      bankName: 'HDFC Bank',
      dailyLimit: 100000,
      status: 'APPROVED',
      autoApproved: false,
      requestedAt: iso(25),
      decidedAt: iso(24),
      decidedBy: 'Platform Admin',
    },
    {
      id: 'req_2002',
      userId: 'usr_demo',
      userName: 'Aarav Sharma',
      userEmail: 'demo@paynexus.com',
      type: 'UPI',
      upiId: 'aarav@okhdfc',
      bankName: 'HDFC Bank',
      dailyLimit: 50000,
      status: 'APPROVED',
      autoApproved: false,
      requestedAt: iso(20),
      decidedAt: iso(20),
      decidedBy: 'Platform Admin',
    },
    {
      id: 'req_2003',
      userId: 'usr_priya',
      userName: 'Priya Nair',
      userEmail: 'priya@paynexus.com',
      type: 'DEBIT_CARD',
      cardHolderName: 'Priya Nair',
      cardLast4: '8811',
      cardNumberMasked: '5241 **** **** 8811',
      expiryMonth: '04',
      expiryYear: '2028',
      bankName: 'ICICI Bank',
      dailyLimit: 75000,
      status: 'PENDING',
      autoApproved: false,
      requestedAt: iso(0, 9),
    },
    {
      id: 'req_2004',
      userId: 'usr_priya',
      userName: 'Priya Nair',
      userEmail: 'priya@paynexus.com',
      type: 'CREDIT_CARD',
      cardHolderName: 'Priya Nair',
      cardLast4: '9012',
      cardNumberMasked: '4024 **** **** 9012',
      expiryMonth: '12',
      expiryYear: '2027',
      bankName: 'Axis Bank',
      dailyLimit: 150000,
      status: 'REJECTED',
      autoApproved: false,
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
      userId: 'usr_demo',
      type: 'CREDIT_CARD',
      displayLabel: 'Visa •• 4242',
      bankName: 'HDFC Bank',
      dailyLimit: 100000,
      status: 'ACTIVE',
      approvedAt: iso(24),
    },
    {
      id: 'ins_3002',
      requestId: 'req_2002',
      userId: 'usr_demo',
      type: 'UPI',
      displayLabel: 'aarav@okhdfc',
      bankName: 'HDFC Bank',
      dailyLimit: 50000,
      status: 'ACTIVE',
      approvedAt: iso(20),
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'pay_90001',
      paymentId: 'pay_90001',
      sessionId: 'cks_seed_90001',
      userId: 'usr_demo',
      merchantId: SHOPKART.id,
      merchantName: SHOPKART.name,
      orderId: 'ORD-88121',
      description: 'Order ORD-88121 — Electronics',
      amount: 2499,
      refundedAmount: 0,
      currency: 'INR',
      instrumentId: 'ins_3001',
      instrumentLabel: 'Visa •• 4242',
      type: 'CREDIT_CARD',
      status: 'SUCCESS',
      createdAt: iso(3, 14),
    },
    {
      id: 'pay_90002',
      paymentId: 'pay_90002',
      sessionId: 'cks_seed_90002',
      userId: 'usr_demo',
      merchantId: SHOPKART.id,
      merchantName: SHOPKART.name,
      orderId: 'ORD-88134',
      description: 'Order ORD-88134 — Groceries',
      amount: 649,
      refundedAmount: 0,
      currency: 'INR',
      instrumentId: 'ins_3002',
      instrumentLabel: 'aarav@okhdfc',
      type: 'UPI',
      status: 'SUCCESS',
      createdAt: iso(1, 18),
    },
    {
      id: 'pay_90003',
      paymentId: 'pay_90003',
      sessionId: 'cks_seed_90003',
      userId: 'usr_demo',
      merchantId: SHOPKART.id,
      merchantName: SHOPKART.name,
      orderId: 'ORD-88140',
      description: 'Order ORD-88140 — Accessories',
      amount: 1001,
      refundedAmount: 0,
      currency: 'INR',
      instrumentId: 'ins_3001',
      instrumentLabel: 'Visa •• 4242',
      type: 'CREDIT_CARD',
      status: 'FAILED',
      failureReason: 'Payment declined by issuing bank',
      createdAt: iso(0, 8),
    },
  ];

  // Wallet history for the demo user: initial credit -> approved fund request -> two payments.
  const ledger: DbLedgerEntry[] = [
    {
      id: 'led_4004',
      userId: 'usr_demo',
      type: 'DEBIT',
      amount: 649,
      balanceAfter: 56852,
      reason: 'PAYMENT',
      reference: 'pay_90002',
      description: 'Payment to ShopKart — ORD-88134',
      createdAt: iso(1, 18),
    },
    {
      id: 'led_4003',
      userId: 'usr_demo',
      type: 'DEBIT',
      amount: 2499,
      balanceAfter: 57501,
      reason: 'PAYMENT',
      reference: 'pay_90001',
      description: 'Payment to ShopKart — ORD-88121',
      createdAt: iso(3, 14),
    },
    {
      id: 'led_4002',
      userId: 'usr_demo',
      type: 'CREDIT',
      amount: 10000,
      balanceAfter: 60000,
      reason: 'FUND_REQUEST',
      reference: 'fnd_6001',
      description: 'Fund request approved',
      createdAt: iso(5, 12),
    },
    {
      id: 'led_4001',
      userId: 'usr_demo',
      type: 'CREDIT',
      amount: WALLET_INITIAL_CREDIT,
      balanceAfter: WALLET_INITIAL_CREDIT,
      reason: 'INITIAL_CREDIT',
      reference: 'req_2001',
      description: 'Welcome credit — first payment method approved',
      createdAt: iso(24),
    },
  ];

  const wallets: Wallet[] = [
    {
      id: 'wal_demo',
      userId: 'usr_demo',
      balance: 56852,
      currency: 'INR',
      initialCreditGranted: true,
      updatedAt: iso(1, 18),
    },
  ];

  const pendingRequestedAt = minutesAgo(15);
  const fundRequests: FundRequest[] = [
    {
      id: 'fnd_6001',
      userId: 'usr_demo',
      userName: 'Aarav Sharma',
      userEmail: 'demo@paynexus.com',
      amount: 10000,
      reason: 'Festival shopping budget',
      status: 'APPROVED',
      autoApproved: false,
      requestedAt: iso(5, 11),
      decidedAt: iso(5, 12),
      decidedBy: 'Platform Admin',
    },
    {
      id: 'fnd_6002',
      userId: 'usr_demo',
      userName: 'Aarav Sharma',
      userEmail: 'demo@paynexus.com',
      amount: 5000,
      reason: 'Top-up for electronics sale',
      status: 'PENDING',
      autoApproved: false,
      requestedAt: pendingRequestedAt,
    },
  ];

  const merchants: DbMerchant[] = [
    {
      id: SHOPKART.id,
      ownerUserId: 'usr_admin',
      ownerName: 'Platform Admin',
      ownerEmail: 'admin@paynexus.com',
      name: SHOPKART.name,
      website: 'http://localhost:3000/checkout',
      callbackUrl: 'http://localhost:3000/checkout/result',
      status: 'ACTIVE',
      apiKey: SHOPKART.apiKey,
      apiSecret: SHOPKART.apiSecret,
      webhookSecret: SHOPKART.webhookSecret,
      keysGeneratedAt: iso(59),
      createdAt: iso(60),
      decidedAt: iso(60),
    },
    {
      id: 'mrc_priyacrafts',
      ownerUserId: 'usr_priya',
      ownerName: 'Priya Nair',
      ownerEmail: 'priya@paynexus.com',
      name: "Priya's Crafts",
      website: 'https://priyascrafts.example.com',
      callbackUrl: 'https://priyascrafts.example.com/paynexus/callback',
      webhookUrl: 'https://priyascrafts.example.com/paynexus/webhook',
      status: 'PENDING',
      createdAt: iso(1, 11),
    },
  ];

  const invites: DbInvite[] = [
    {
      id: 'inv_7001',
      email: 'ops@paynexus.com',
      invitedBy: 'Platform Admin',
      status: 'PENDING',
      createdAt: iso(1),
      expiresAt: new Date(Date.parse(iso(1)) + ADMIN_INVITE_TTL_MS).toISOString(),
      token: 'demo-invite-token-ops',
    },
  ];

  return {
    users,
    requests,
    instruments,
    wallets,
    ledger,
    fundRequests,
    transactions,
    merchants,
    invites,
    sessions: [],
  };
}

/* ------------------------------------------------------------------ */
/* Storage helpers                                                      */
/* ------------------------------------------------------------------ */

function isValidShape(v: unknown): v is DbShape {
  if (!v || typeof v !== 'object') return false;
  const keys: (keyof DbShape)[] = [
    'users',
    'requests',
    'instruments',
    'wallets',
    'ledger',
    'fundRequests',
    'transactions',
    'merchants',
    'invites',
    'sessions',
  ];
  return keys.every((k) => Array.isArray((v as Record<string, unknown>)[k]));
}

/**
 * Always re-read localStorage (no in-memory cache) so that several tabs — e.g.
 * an admin in one and a user in another — see each other's changes.
 */
function read(): DbShape {
  if (typeof window === 'undefined') return seed();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidShape(parsed)) return parsed;
    }
  } catch {
    /* corrupted storage — reseed below */
  }
  const fresh = seed();
  write(fresh);
  return fresh;
}

function write(next: DbShape): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  }
}

export const db = {
  read,
  write,
  reset(): void {
    write(seed());
  },
};
