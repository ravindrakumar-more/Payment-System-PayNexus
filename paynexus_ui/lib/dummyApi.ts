import type { AcceptInviteInput, PayNexusApi, RegisterInput } from './apiClient';
import {
  ADMIN_INVITE_TTL_MS,
  CHECKOUT_SESSION_TTL_MS,
  DAILY_LIMIT_MAX,
  DAILY_LIMIT_MIN,
  DECLINE_AMOUNT_SUFFIX,
  FUND_AUTO_APPROVE_AFTER_MS,
  FUND_REQUEST_MAX,
  FUND_REQUEST_MIN,
  WALLET_INITIAL_CREDIT,
} from './config';
import {
  DEMO_PRODUCTS,
  SHOPKART,
  db,
  type DbCheckoutSession,
  type DbInvite,
  type DbLedgerEntry,
  type DbMerchant,
  type DbShape,
  type DbUser,
} from './dummyStore';
import { ApiError } from './errors';
import { getStoredSession, handleUnauthorized } from './session';
import type {
  AdminInvite,
  AuthSession,
  CreatePaymentMethodRequest,
  FundRequest,
  HostedSession,
  LedgerEntry,
  LedgerReason,
  Merchant,
  PaymentMethodRequest,
  PaymentMethodType,
  Transaction,
  User,
  Wallet,
} from './types';

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

const delay = (ms = 300) => new Promise<void>((r) => setTimeout(r, ms));
const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
const nowIso = () => new Date().toISOString();
const newestFirst = <T>(items: T[], key: (t: T) => string) => [...items].sort((a, b) => key(b).localeCompare(key(a)));

const bad = (message: string, code = 'invalid_request') => new ApiError(400, message, code);
const notFound = (message: string, code = 'not_found') => new ApiError(404, message, code);
const conflict = (message: string, code = 'conflict') => new ApiError(409, message, code);
const unprocessable = (message: string, code = 'business_rule') => new ApiError(422, message, code);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9 \-]{8,20}$/;
const UPI_RE = /^[\w.\-]{2,}@[a-zA-Z]{2,}$/;

function validatePassword(password: string) {
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw bad('Password must be at least 8 characters and contain a letter and a digit.');
  }
}

function validateProfile(fullName: string, phone: string) {
  const name = fullName.trim();
  if (name.length < 3 || name.length > 80) throw bad('Full name must be between 3 and 80 characters.');
  if (!PHONE_RE.test(phone.trim())) throw bad('Enter a valid phone number.');
}

export function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

function cardBrand(firstDigit: string): string {
  switch (firstDigit) {
    case '4':
      return 'Visa';
    case '5':
      return 'Mastercard';
    case '6':
      return 'RuPay';
    case '3':
      return 'Amex';
    default:
      return 'Card';
  }
}

/**
 * Deterministic stand-in for HMAC-SHA256 (the real backend uses a real HMAC).
 * Produces 64 hex chars from key + message so verify() can recompute it.
 */
function fakeSignature(key: string, message: string): string {
  let out = '';
  for (let round = 0; round < 8; round++) {
    let h = (0x811c9dc5 ^ round) >>> 0;
    const input = `${key}:${round}:${message}`;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    out += h.toString(16).padStart(8, '0');
  }
  return out;
}

const origin = () => (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

/* ---------------- Mapping internal records to API shapes ---------------- */

function toUser(u: DbUser): User {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    emailVerified: u.emailVerified,
    active: u.active,
    createdAt: u.createdAt,
  };
}

function toMerchant(m: DbMerchant): Merchant {
  const { apiSecret: _secret, webhookSecret: _whsec, ...rest } = m;
  return rest;
}

function toLedger(e: DbLedgerEntry): LedgerEntry {
  const { userId: _userId, ...rest } = e;
  return rest;
}

function toInvite(i: DbInvite): AdminInvite {
  // Dummy mode keeps the token on the read model so the admin UI can show the
  // accept link (there is no email). The real API never returns it.
  return { ...i };
}

function toHostedSession(s: DbCheckoutSession): HostedSession {
  return {
    id: s.id,
    merchantId: s.merchantId,
    merchantName: s.merchantName,
    amount: s.amount,
    currency: s.currency,
    orderId: s.orderId,
    description: s.description,
    status: s.status,
    expiresAt: s.expiresAt,
  };
}

/* ---------------- Auth / scoping (mimics the JWT subject) ---------------- */

const TOKEN_PREFIX = 'dummy.';

function makeSession(u: DbUser): AuthSession {
  return {
    user: toUser(u),
    accessToken: `${TOKEN_PREFIX}${u.id}.${Math.random().toString(36).slice(2)}`,
    expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
  };
}

function unauthorized(): ApiError {
  handleUnauthorized();
  return new ApiError(401, 'Your session has expired. Please sign in again.', 'unauthorized');
}

function currentUser(d: DbShape): DbUser {
  const token = getStoredSession()?.accessToken;
  if (!token || !token.startsWith(TOKEN_PREFIX)) throw unauthorized();
  const userId = token.slice(TOKEN_PREFIX.length).split('.')[0];
  const user = d.users.find((u) => u.id === userId);
  if (!user || !user.active) throw unauthorized();
  return user;
}

function currentAdmin(d: DbShape): DbUser {
  const user = currentUser(d);
  if (user.role !== 'ADMIN') throw new ApiError(403, 'Admin access required.', 'forbidden');
  return user;
}

/* ---------------- Wallet helpers ---------------- */

function walletFor(d: DbShape, userId: string): Wallet {
  let wallet = d.wallets.find((w) => w.userId === userId);
  if (!wallet) {
    wallet = {
      id: uid('wal'),
      userId,
      balance: 0,
      currency: 'INR',
      initialCreditGranted: false,
      updatedAt: nowIso(),
    };
    d.wallets.push(wallet);
  }
  return wallet;
}

function postLedger(
  d: DbShape,
  userId: string,
  type: 'CREDIT' | 'DEBIT',
  amount: number,
  reason: LedgerReason,
  reference: string,
  description: string
): void {
  const wallet = walletFor(d, userId);
  wallet.balance = Math.round((wallet.balance + (type === 'CREDIT' ? amount : -amount)) * 100) / 100;
  wallet.updatedAt = nowIso();
  d.ledger.push({
    id: uid('led'),
    userId,
    type,
    amount,
    balanceAfter: wallet.balance,
    reason,
    reference,
    description,
    createdAt: wallet.updatedAt,
  });
}

/* ---------------- Lazy "scheduler" ---------------- */

/**
 * The backend runs schedulers; the dummy store catches up whenever it is read:
 * - PENDING fund requests past autoApproveAt are auto-approved and credited
 * - PENDING admin invites past expiresAt become EXPIRED
 * - CREATED checkout sessions past expiresAt become EXPIRED
 */
function housekeeping(d: DbShape): boolean {
  const now = Date.now();
  let changed = false;

  for (const f of d.fundRequests) {
    if (f.status !== 'PENDING') continue;
    if (!f.autoApproveAt) {
      f.autoApproveAt = new Date(Date.parse(f.requestedAt) + FUND_AUTO_APPROVE_AFTER_MS).toISOString();
      changed = true;
    }
    if (Date.parse(f.autoApproveAt) <= now) {
      f.status = 'APPROVED';
      f.autoApproved = true;
      f.decidedBy = 'System (auto-approval)';
      f.decidedAt = f.autoApproveAt;
      postLedger(d, f.userId, 'CREDIT', f.amount, 'FUND_REQUEST', f.id, 'Fund request auto-approved');
      changed = true;
    }
  }

  for (const inv of d.invites) {
    if (inv.status === 'PENDING' && Date.parse(inv.expiresAt) <= now) {
      inv.status = 'EXPIRED';
      changed = true;
    }
  }

  for (const s of d.sessions) {
    if (s.status === 'CREATED' && Date.parse(s.expiresAt) <= now) {
      s.status = 'EXPIRED';
      changed = true;
    }
  }
  return changed;
}

function load(): DbShape {
  const d = db.read();
  if (housekeeping(d)) db.write(d);
  return d;
}

/* ---------------- Checkout helpers ---------------- */

function merchantSecret(d: DbShape, merchantId: string): string {
  return d.merchants.find((m) => m.id === merchantId)?.webhookSecret ?? '';
}

function signResult(d: DbShape, s: DbCheckoutSession, paymentId: string, status: string): string {
  return fakeSignature(merchantSecret(d, s.merchantId), `${s.id}|${paymentId}|${s.orderId}|${status}`);
}

function callbackRedirect(d: DbShape, s: DbCheckoutSession, paymentId: string, status: string): string {
  const url = new URL(s.callbackUrl);
  url.searchParams.set('paynexus_session_id', s.id);
  url.searchParams.set('paynexus_payment_id', paymentId);
  url.searchParams.set('paynexus_order_id', s.orderId);
  url.searchParams.set('status', status);
  url.searchParams.set('paynexus_signature', signResult(d, s, paymentId, status));
  return url.toString();
}

function assertSessionPayable(s: DbCheckoutSession): void {
  if (s.status === 'COMPLETED') throw unprocessable('This checkout session is already completed.', 'session_completed');
  if (s.status === 'CANCELLED') throw unprocessable('This checkout session was cancelled.', 'session_completed');
  if (s.status === 'EXPIRED' || Date.parse(s.expiresAt) <= Date.now()) {
    throw unprocessable('This checkout session has expired.', 'session_expired');
  }
}

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/* ------------------------------------------------------------------ */
/* Dummy-only helpers used by the UI                                    */
/* ------------------------------------------------------------------ */

/** The "email link" token for a user (dummy mode prefills it on /verify-email). */
export function dummyVerificationToken(email: string): string | undefined {
  return db.read().users.find((u) => u.email.toLowerCase() === email.toLowerCase())?.verificationToken;
}

export function resetDummyData(): void {
  db.reset();
}

/* ------------------------------------------------------------------ */
/* Implementation                                                       */
/* ------------------------------------------------------------------ */

export const dummyApi: PayNexusApi = {
  /* ---------------- Auth ---------------- */

  async register(input: RegisterInput) {
    await delay(600);
    const d = load();
    validateProfile(input.fullName, input.phone);
    if (!EMAIL_RE.test(input.email.trim())) throw bad('Enter a valid email address.');
    validatePassword(input.password);
    const email = input.email.trim();
    if (d.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw conflict('An account with this email already exists.', 'duplicate_email');
    }
    const user: DbUser = {
      id: uid('usr'),
      fullName: input.fullName.trim(),
      email,
      phone: input.phone.trim(),
      role: 'USER',
      emailVerified: false,
      active: true,
      password: input.password,
      verificationToken: uid('verify'),
      createdAt: nowIso(),
    };
    d.users.push(user);
    db.write(d);
    return makeSession(user);
  },

  async login(email, password) {
    await delay(500);
    const d = load();
    const user = d.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || user.password !== password) {
      throw new ApiError(401, 'Invalid email or password.', 'bad_credentials');
    }
    if (!user.active) throw new ApiError(401, 'This account has been deactivated.', 'account_disabled');
    return makeSession(user);
  },

  async verifyEmail(token) {
    await delay(500);
    const d = load();
    const user = d.users.find((u) => u.verificationToken && u.verificationToken === token.trim());
    if (!user) throw bad('Invalid or expired verification link.', 'invalid_token');
    user.emailVerified = true;
    user.verificationToken = undefined;
    db.write(d);
    return { user: toUser(user), emailVerified: true };
  },

  async resendVerification(email) {
    await delay(400);
    const d = load();
    const user = d.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (user && !user.emailVerified && !user.verificationToken) {
      user.verificationToken = uid('verify');
      db.write(d);
    }
  },

  async me() {
    await delay(150);
    return toUser(currentUser(load()));
  },

  /* ---------------- Requests & instruments ---------------- */

  async getMyRequests() {
    await delay();
    const d = load();
    const me = currentUser(d);
    return newestFirst(
      d.requests.filter((r) => r.userId === me.id),
      (r) => r.requestedAt
    );
  },

  async createRequest(input: CreatePaymentMethodRequest) {
    await delay(700);
    const d = load();
    const me = currentUser(d);
    const types: PaymentMethodType[] = ['CREDIT_CARD', 'DEBIT_CARD', 'UPI'];
    if (!types.includes(input.type)) throw bad('Unknown payment method type.');
    if (!input.bankName) throw bad('Please choose a bank.');
    if (!Number.isFinite(input.dailyLimit) || input.dailyLimit < DAILY_LIMIT_MIN || input.dailyLimit > DAILY_LIMIT_MAX) {
      throw bad(`Daily limit must be between ₹${DAILY_LIMIT_MIN.toLocaleString('en-IN')} and ₹${DAILY_LIMIT_MAX.toLocaleString('en-IN')}.`);
    }

    const base = {
      id: uid('req'),
      userId: me.id,
      userName: me.fullName,
      userEmail: me.email,
      type: input.type,
      bankName: input.bankName,
      dailyLimit: input.dailyLimit,
      status: 'PENDING' as const,
      autoApproved: false,
      requestedAt: nowIso(),
    };

    let created: PaymentMethodRequest;
    if (input.type === 'UPI') {
      const upiId = (input.upiId ?? '').trim();
      if (!UPI_RE.test(upiId)) throw bad('Enter a valid UPI ID, e.g. name@bank.');
      created = { ...base, upiId };
    } else {
      if (!me.emailVerified) {
        throw unprocessable('Verify your email before requesting a card.', 'email_not_verified');
      }
      const digits = (input.cardNumber ?? '').replace(/\D/g, '');
      if (!/^\d{16}$/.test(digits) || !luhnValid(digits)) {
        throw bad('Card number must be 16 digits and pass the Luhn check.');
      }
      const holder = (input.cardHolderName ?? '').trim();
      if (holder.length < 3) throw bad('Enter the card holder name.');
      const mm = Number(input.expiryMonth);
      const yyyy = Number(input.expiryYear);
      if (!/^\d{2}$/.test(input.expiryMonth ?? '') || mm < 1 || mm > 12 || !/^\d{4}$/.test(input.expiryYear ?? '')) {
        throw bad('Enter a valid expiry month and year.');
      }
      // Card is valid through the last day of its expiry month.
      if (new Date(yyyy, mm, 1).getTime() <= Date.now()) throw bad('Card expiry must be in the future.');
      if (!/^\d{3,4}$/.test(input.cvv ?? '')) throw bad('CVV must be 3 or 4 digits.');
      created = {
        ...base,
        cardHolderName: holder,
        cardLast4: digits.slice(-4),
        cardNumberMasked: `${digits.slice(0, 4)} **** **** ${digits.slice(-4)}`,
        expiryMonth: input.expiryMonth,
        expiryYear: input.expiryYear,
      };
    }

    if (d.requests.some((r) => r.userId === me.id && r.type === input.type && r.status === 'PENDING')) {
      throw conflict('You already have a pending request for this payment method.', 'duplicate_pending_request');
    }
    d.requests.push(created);
    db.write(d);
    return created;
  },

  async getMyInstruments() {
    await delay();
    const d = load();
    const me = currentUser(d);
    return d.instruments.filter((i) => i.userId === me.id && i.status === 'ACTIVE');
  },

  /* ---------------- Wallet ---------------- */

  async getWallet() {
    await delay(200);
    const d = load();
    const me = currentUser(d);
    const existed = d.wallets.some((w) => w.userId === me.id);
    const wallet = walletFor(d, me.id);
    if (!existed) db.write(d);
    return { ...wallet };
  },

  async getLedger() {
    await delay(250);
    const d = load();
    const me = currentUser(d);
    return newestFirst(
      d.ledger.filter((e) => e.userId === me.id),
      (e) => e.createdAt
    ).map(toLedger);
  },

  async getMyFundRequests() {
    await delay(250);
    const d = load();
    const me = currentUser(d);
    return newestFirst(
      d.fundRequests.filter((f) => f.userId === me.id),
      (f) => f.requestedAt
    );
  },

  async createFundRequest(input) {
    await delay(500);
    const d = load();
    const me = currentUser(d);
    const wallet = d.wallets.find((w) => w.userId === me.id);
    if (!wallet?.initialCreditGranted) {
      throw unprocessable(
        'Your wallet is not activated yet — it activates when your first payment method is approved.',
        'wallet_not_activated'
      );
    }
    if (!Number.isFinite(input.amount) || input.amount < FUND_REQUEST_MIN || input.amount > FUND_REQUEST_MAX) {
      throw bad(`Amount must be between ₹${FUND_REQUEST_MIN} and ₹${FUND_REQUEST_MAX.toLocaleString('en-IN')}.`);
    }
    if (input.reason.trim().length < 3) throw bad('Please give a short reason for the request.');
    if (d.fundRequests.some((f) => f.userId === me.id && f.status === 'PENDING')) {
      throw conflict('You already have a pending fund request.', 'duplicate_pending_request');
    }
    const requestedAt = nowIso();
    const created: FundRequest = {
      id: uid('fnd'),
      userId: me.id,
      userName: me.fullName,
      userEmail: me.email,
      amount: Math.round(input.amount * 100) / 100,
      reason: input.reason.trim(),
      status: 'PENDING',
      autoApproved: false,
      requestedAt,
      autoApproveAt: new Date(Date.parse(requestedAt) + FUND_AUTO_APPROVE_AFTER_MS).toISOString(),
    };
    d.fundRequests.push(created);
    db.write(d);
    return created;
  },

  /* ---------------- Transactions ---------------- */

  async getMyTransactions() {
    await delay();
    const d = load();
    const me = currentUser(d);
    return newestFirst(
      d.transactions.filter((t) => t.userId === me.id),
      (t) => t.createdAt
    );
  },

  /* ---------------- Merchants ---------------- */

  async getMyMerchants() {
    await delay();
    const d = load();
    const me = currentUser(d);
    return newestFirst(
      d.merchants.filter((m) => m.ownerUserId === me.id),
      (m) => m.createdAt
    ).map(toMerchant);
  },

  async createMerchant(input) {
    await delay(600);
    const d = load();
    const me = currentUser(d);
    if (!me.emailVerified) {
      throw unprocessable('Verify your email before applying for API access.', 'email_not_verified');
    }
    const name = input.name.trim();
    if (name.length < 2 || name.length > 80) throw bad('Business name must be between 2 and 80 characters.');
    if (!isAbsoluteHttpUrl(input.website)) throw bad('website must be an absolute http(s) URL.');
    if (!isAbsoluteHttpUrl(input.callbackUrl)) throw bad('callbackUrl must be an absolute http(s) URL.');
    if (input.webhookUrl && !isAbsoluteHttpUrl(input.webhookUrl)) {
      throw bad('webhookUrl must be an absolute http(s) URL.');
    }
    const merchant: DbMerchant = {
      id: uid('mrc'),
      ownerUserId: me.id,
      ownerName: me.fullName,
      ownerEmail: me.email,
      name,
      website: input.website.trim(),
      callbackUrl: input.callbackUrl.trim(),
      webhookUrl: input.webhookUrl?.trim() || undefined,
      status: 'PENDING',
      createdAt: nowIso(),
    };
    d.merchants.push(merchant);
    db.write(d);
    return toMerchant(merchant);
  },

  async updateMerchant(id, input) {
    await delay(400);
    const d = load();
    const me = currentUser(d);
    const m = d.merchants.find((x) => x.id === id && x.ownerUserId === me.id);
    if (!m) throw notFound('Merchant not found.');
    if (input.website !== undefined) {
      if (!isAbsoluteHttpUrl(input.website)) throw bad('website must be an absolute http(s) URL.');
      m.website = input.website.trim();
    }
    if (input.callbackUrl !== undefined) {
      if (!isAbsoluteHttpUrl(input.callbackUrl)) throw bad('callbackUrl must be an absolute http(s) URL.');
      m.callbackUrl = input.callbackUrl.trim();
    }
    if (input.webhookUrl !== undefined) {
      if (input.webhookUrl && !isAbsoluteHttpUrl(input.webhookUrl)) {
        throw bad('webhookUrl must be an absolute http(s) URL.');
      }
      m.webhookUrl = input.webhookUrl.trim() || undefined;
    }
    db.write(d);
    return toMerchant(m);
  },

  async generateMerchantKeys(id) {
    await delay(600);
    const d = load();
    const me = currentUser(d);
    const m = d.merchants.find((x) => x.id === id && x.ownerUserId === me.id);
    if (!m) throw notFound('Merchant not found.');
    if (m.status !== 'ACTIVE') {
      throw unprocessable('API keys can only be generated for an ACTIVE merchant.', 'merchant_not_active');
    }
    const rand = () => Math.random().toString(36).slice(2, 14);
    const keys = {
      apiKey: `pk_test_${rand()}${rand()}`,
      apiSecret: `sk_test_${rand()}${rand()}`,
      webhookSecret: `whsec_${rand()}${rand()}`,
    };
    m.apiKey = keys.apiKey;
    m.apiSecret = keys.apiSecret;
    m.webhookSecret = keys.webhookSecret;
    m.keysGeneratedAt = nowIso();
    db.write(d);
    return keys;
  },

  /* ---------------- Admin ---------------- */

  async getAllRequests(status) {
    await delay();
    const d = load();
    currentAdmin(d);
    return newestFirst(
      d.requests.filter((r) => !status || r.status === status),
      (r) => r.requestedAt
    );
  },

  async decideRequest(id, decision, adminNote) {
    await delay(600);
    const d = load();
    const admin = currentAdmin(d);
    const req = d.requests.find((r) => r.id === id);
    if (!req) throw notFound('Request not found.');
    if (req.status !== 'PENDING') throw conflict('This request has already been decided.', 'already_decided');
    const note = adminNote?.trim();
    if (decision === 'REJECTED' && !note) throw unprocessable('An admin note is required when rejecting.', 'note_required');

    req.status = decision;
    req.adminNote = note || undefined;
    req.decidedAt = nowIso();
    req.decidedBy = admin.fullName;

    if (decision === 'APPROVED') {
      d.instruments.push({
        id: uid('ins'),
        requestId: req.id,
        userId: req.userId,
        type: req.type,
        displayLabel:
          req.type === 'UPI'
            ? req.upiId ?? ''
            : `${cardBrand((req.cardNumberMasked ?? '')[0] ?? '')} •• ${req.cardLast4 ?? ''}`,
        bankName: req.bankName,
        dailyLimit: req.dailyLimit,
        status: 'ACTIVE',
        approvedAt: req.decidedAt,
      });
      const wallet = walletFor(d, req.userId);
      if (!wallet.initialCreditGranted) {
        wallet.initialCreditGranted = true;
        postLedger(
          d,
          req.userId,
          'CREDIT',
          WALLET_INITIAL_CREDIT,
          'INITIAL_CREDIT',
          req.id,
          'Welcome credit — first payment method approved'
        );
      }
    }
    db.write(d);
    return { ...req };
  },

  async getAllFundRequests(status) {
    await delay();
    const d = load();
    currentAdmin(d);
    return newestFirst(
      d.fundRequests.filter((f) => !status || f.status === status),
      (f) => f.requestedAt
    );
  },

  async decideFundRequest(id, decision, adminNote) {
    await delay(500);
    const d = load();
    const admin = currentAdmin(d);
    const f = d.fundRequests.find((x) => x.id === id);
    if (!f) throw notFound('Fund request not found.');
    if (f.status !== 'PENDING') throw conflict('This fund request has already been decided.', 'already_decided');
    const note = adminNote?.trim();
    if (decision === 'REJECTED' && !note) throw unprocessable('An admin note is required when rejecting.', 'note_required');
    f.status = decision;
    f.adminNote = note || undefined;
    f.decidedAt = nowIso();
    f.decidedBy = admin.fullName;
    if (decision === 'APPROVED') {
      postLedger(d, f.userId, 'CREDIT', f.amount, 'FUND_REQUEST', f.id, 'Fund request approved');
    }
    db.write(d);
    return { ...f };
  },

  async getAllMerchants(status) {
    await delay();
    const d = load();
    currentAdmin(d);
    return newestFirst(
      d.merchants.filter((m) => !status || m.status === status),
      (m) => m.createdAt
    ).map(toMerchant);
  },

  async decideMerchant(id, decision, adminNote) {
    await delay(500);
    const d = load();
    currentAdmin(d);
    const m = d.merchants.find((x) => x.id === id);
    if (!m) throw notFound('Merchant not found.');
    const note = adminNote?.trim();
    const allowed: Record<typeof decision, Merchant['status'][]> = {
      APPROVED: ['PENDING', 'SUSPENDED'],
      REJECTED: ['PENDING'],
      SUSPENDED: ['ACTIVE'],
    };
    if (!allowed[decision].includes(m.status)) {
      throw conflict(`A ${m.status} merchant cannot be ${decision.toLowerCase()}.`, 'invalid_state');
    }
    if (decision === 'REJECTED' && !note) throw unprocessable('An admin note is required when rejecting.', 'note_required');
    m.status = decision === 'APPROVED' ? 'ACTIVE' : decision;
    m.adminNote = note || undefined;
    m.decidedAt = nowIso();
    db.write(d);
    return toMerchant(m);
  },

  async getAllTransactions() {
    await delay();
    const d = load();
    currentAdmin(d);
    return newestFirst(d.transactions, (t) => t.createdAt);
  },

  async getAllUsers() {
    await delay();
    const d = load();
    currentAdmin(d);
    return newestFirst(d.users, (u) => u.createdAt).map(toUser);
  },

  async getAdmins() {
    await delay();
    const d = load();
    currentAdmin(d);
    return newestFirst(
      d.users.filter((u) => u.role === 'ADMIN'),
      (u) => u.createdAt
    ).map(toUser);
  },

  async deactivateAdmin(userId) {
    await delay(400);
    const d = load();
    const me = currentAdmin(d);
    const target = d.users.find((u) => u.id === userId && u.role === 'ADMIN');
    if (!target) throw notFound('Admin not found.');
    if (target.id === me.id) throw unprocessable('You cannot deactivate your own account.', 'cannot_deactivate_self');
    const activeAdmins = d.users.filter((u) => u.role === 'ADMIN' && u.active);
    if (target.active && activeAdmins.length <= 1) {
      throw unprocessable('At least one active admin is required.', 'last_admin');
    }
    target.active = false;
    db.write(d);
  },

  async activateAdmin(userId) {
    await delay(400);
    const d = load();
    currentAdmin(d);
    const target = d.users.find((u) => u.id === userId && u.role === 'ADMIN');
    if (!target) throw notFound('Admin not found.');
    target.active = true;
    db.write(d);
  },

  async getInvites() {
    await delay();
    const d = load();
    currentAdmin(d);
    return newestFirst(d.invites, (i) => i.createdAt).map(toInvite);
  },

  async createInvite(email) {
    await delay(500);
    const d = load();
    const admin = currentAdmin(d);
    const normalized = email.trim();
    if (!EMAIL_RE.test(normalized)) throw bad('Enter a valid email address.');
    if (d.users.some((u) => u.email.toLowerCase() === normalized.toLowerCase())) {
      throw conflict('A user with this email already exists.', 'duplicate_email');
    }
    if (d.invites.some((i) => i.status === 'PENDING' && i.email.toLowerCase() === normalized.toLowerCase())) {
      throw conflict('An invite is already pending for this email.', 'duplicate_invite');
    }
    const createdAt = nowIso();
    const invite: DbInvite = {
      id: uid('inv'),
      email: normalized,
      invitedBy: admin.fullName,
      status: 'PENDING',
      createdAt,
      expiresAt: new Date(Date.parse(createdAt) + ADMIN_INVITE_TTL_MS).toISOString(),
      token: uid('invtok'),
    };
    d.invites.push(invite);
    db.write(d);
    return toInvite(invite);
  },

  async revokeInvite(id) {
    await delay(400);
    const d = load();
    currentAdmin(d);
    const inv = d.invites.find((i) => i.id === id);
    if (!inv) throw notFound('Invite not found.');
    if (inv.status !== 'PENDING') throw conflict('Only pending invites can be revoked.', 'invalid_state');
    inv.status = 'REVOKED';
    db.write(d);
  },

  /* ---------------- Admin invites (public) ---------------- */

  async getAdminInvite(token) {
    await delay(300);
    const d = load();
    const inv = d.invites.find((i) => i.token === token && i.status === 'PENDING');
    if (!inv) throw notFound('This invite is invalid, already used or expired.', 'invite_not_found');
    return { email: inv.email, invitedBy: inv.invitedBy, expiresAt: inv.expiresAt };
  },

  async acceptAdminInvite(token, input: AcceptInviteInput) {
    await delay(600);
    const d = load();
    const inv = d.invites.find((i) => i.token === token && i.status === 'PENDING');
    if (!inv) throw notFound('This invite is invalid, already used or expired.', 'invite_not_found');
    validateProfile(input.fullName, input.phone);
    validatePassword(input.password);
    if (d.users.some((u) => u.email.toLowerCase() === inv.email.toLowerCase())) {
      throw conflict('An account with this email already exists.', 'duplicate_email');
    }
    const user: DbUser = {
      id: uid('usr'),
      fullName: input.fullName.trim(),
      email: inv.email,
      phone: input.phone.trim(),
      role: 'ADMIN',
      emailVerified: true,
      active: true,
      password: input.password,
      createdAt: nowIso(),
    };
    d.users.push(user);
    inv.status = 'ACCEPTED';
    db.write(d);
    return makeSession(user);
  },

  /* ---------------- Demo store (ShopKart) ---------------- */

  async getDemoProducts() {
    await delay(200);
    currentUser(load());
    return DEMO_PRODUCTS.map((p) => ({ ...p }));
  },

  async createDemoOrder(productId) {
    await delay(500);
    const d = load();
    currentUser(d);
    const product = DEMO_PRODUCTS.find((p) => p.id === productId);
    if (!product) throw notFound('Product not found.');
    const shopkart = d.merchants.find((m) => m.id === SHOPKART.id);
    if (!shopkart || shopkart.status !== 'ACTIVE') {
      throw unprocessable('ShopKart is not accepting payments right now (merchant is not ACTIVE).');
    }
    let orderId = '';
    do {
      orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    } while (d.sessions.some((s) => s.merchantId === shopkart.id && s.orderId === orderId));

    const createdAt = nowIso();
    const session: DbCheckoutSession = {
      id: uid('cks'),
      merchantId: shopkart.id,
      merchantName: shopkart.name,
      amount: product.price,
      currency: 'INR',
      orderId,
      description: `Order ${orderId} — ${product.name}`,
      status: 'CREATED',
      callbackUrl: `${origin()}/checkout/result`,
      paymentId: null,
      expiresAt: new Date(Date.parse(createdAt) + CHECKOUT_SESSION_TTL_MS).toISOString(),
      createdAt,
    };
    d.sessions.push(session);
    db.write(d);
    return { orderId, sessionId: session.id, checkoutUrl: `${origin()}/pay?session=${session.id}` };
  },

  async verifyDemoPayment(input) {
    await delay(400);
    const d = load();
    currentUser(d);
    const session = d.sessions.find((s) => s.id === input.sessionId);
    if (!session) throw notFound('Checkout session not found.', 'session_not_found');
    const expected = signResult(d, session, input.paymentId ?? '', input.status);
    const valid = expected === input.signature && session.orderId === input.orderId;
    const payment = input.paymentId ? d.transactions.find((t) => t.paymentId === input.paymentId) : undefined;
    return { valid, status: input.status, payment: payment ? { ...payment } : undefined };
  },

  /* ---------------- Hosted checkout ---------------- */

  async getHostedSession(id) {
    await delay(300);
    const d = load();
    const s = d.sessions.find((x) => x.id === id);
    if (!s) throw notFound('Checkout session not found.', 'session_not_found');
    return toHostedSession(s);
  },

  async getHostedInstruments() {
    await delay(300);
    const d = load();
    const me = currentUser(d);
    const existed = d.wallets.some((w) => w.userId === me.id);
    const wallet = walletFor(d, me.id);
    if (!existed) db.write(d);
    return {
      instruments: d.instruments.filter((i) => i.userId === me.id && i.status === 'ACTIVE'),
      walletBalance: wallet.balance,
    };
  },

  async payHostedSession(id, instrumentId) {
    await delay(1200);
    const d = load();
    const me = currentUser(d);
    const s = d.sessions.find((x) => x.id === id);
    if (!s) throw notFound('Checkout session not found.', 'session_not_found');
    assertSessionPayable(s);

    const inst = d.instruments.find((i) => i.id === instrumentId && i.userId === me.id);
    if (!inst) throw notFound('Payment method not found.', 'instrument_not_found');
    if (inst.status !== 'ACTIVE') throw unprocessable('This payment method is inactive.', 'instrument_inactive');

    // Same order and outcome as the backend (GatewayService.decide): business declines are recorded as
    // FAILED payments (customer may retry with another method), not thrown as errors.
    const since = startOfToday();
    const spentToday = d.transactions
      .filter(
        (t) =>
          t.instrumentId === inst.id &&
          (t.status === 'SUCCESS' || t.status === 'PARTIALLY_REFUNDED') &&
          Date.parse(t.createdAt) >= since
      )
      .reduce((sum, t) => sum + t.amount - (t.refundedAmount ?? 0), 0);

    const wallet = walletFor(d, me.id);
    let failureReason: string | undefined;
    if (String(Math.floor(s.amount)).endsWith(DECLINE_AMOUNT_SUFFIX)) {
      failureReason = 'Payment declined by issuing bank';
    } else if (spentToday + s.amount > inst.dailyLimit) {
      failureReason = 'Daily limit exceeded for this payment method';
    } else if (wallet.balance < s.amount) {
      failureReason = 'Insufficient wallet balance';
    }

    const paymentId = uid('pay');
    const payment: Transaction = {
      id: paymentId,
      paymentId,
      sessionId: s.id,
      userId: me.id,
      merchantId: s.merchantId,
      merchantName: s.merchantName,
      orderId: s.orderId,
      description: s.description,
      amount: s.amount,
      refundedAmount: 0,
      currency: 'INR',
      instrumentId: inst.id,
      instrumentLabel: inst.displayLabel,
      type: inst.type,
      status: failureReason ? 'FAILED' : 'SUCCESS',
      failureReason,
      createdAt: nowIso(),
    };
    d.transactions.push(payment);

    let redirectUrl: string | null = null;
    if (!failureReason) {
      postLedger(d, me.id, 'DEBIT', s.amount, 'PAYMENT', paymentId, `Payment to ${s.merchantName} — ${s.orderId}`);
      s.status = 'COMPLETED';
      s.paymentId = paymentId;
      redirectUrl = callbackRedirect(d, s, paymentId, 'SUCCESS');
    }
    db.write(d);
    return { payment: { ...payment }, redirectUrl };
  },

  async returnToMerchant(id, status) {
    await delay(300);
    const d = load();
    const me = currentUser(d);
    const s = d.sessions.find((x) => x.id === id);
    if (!s) throw notFound('Checkout session not found.', 'session_not_found');
    if (s.status === 'COMPLETED') {
      throw unprocessable('This checkout session is already completed.', 'session_completed');
    }
    const lastFailed =
      status === 'FAILED'
        ? newestFirst(
            d.transactions.filter((t) => t.sessionId === s.id && t.userId === me.id && t.status === 'FAILED'),
            (t) => t.createdAt
          )[0]
        : undefined;
    const paymentId = lastFailed?.paymentId ?? '';
    if (s.status === 'CREATED') s.status = 'CANCELLED';
    db.write(d);
    return { redirectUrl: callbackRedirect(d, s, paymentId, status) };
  },
};
