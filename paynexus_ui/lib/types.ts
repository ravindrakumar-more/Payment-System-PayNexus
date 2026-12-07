/* Types mirror docs/api/UI_BACKEND_API.md and docs/api/PAYMENT_GATEWAY_API.md */

export type Role = 'USER' | 'ADMIN';
export type PaymentMethodType = 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI';
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type Decision = 'APPROVED' | 'REJECTED';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  emailVerified: boolean;
  active: boolean;
  createdAt: string;
}

export interface AuthSession {
  user: User;
  accessToken: string;
  expiresAt: string;
}

export interface PaymentMethodRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  type: PaymentMethodType;
  cardHolderName?: string;
  cardLast4?: string;
  /** e.g. "4532 **** **** 4242" */
  cardNumberMasked?: string;
  expiryMonth?: string;
  expiryYear?: string;
  upiId?: string;
  bankName?: string;
  dailyLimit: number;
  status: RequestStatus;
  adminNote?: string;
  autoApproved: boolean;
  requestedAt: string;
  decidedAt?: string;
  decidedBy?: string;
}

/** Body of POST /requests (the only place the full card number / CVV is sent). */
export interface CreatePaymentMethodRequest {
  type: PaymentMethodType;
  cardHolderName?: string;
  cardNumber?: string;
  expiryMonth?: string;
  expiryYear?: string;
  cvv?: string;
  upiId?: string;
  bankName: string;
  dailyLimit: number;
}

/** An APPROVED instrument the user can pay with. */
export interface PaymentInstrument {
  id: string;
  requestId: string;
  userId: string;
  type: PaymentMethodType;
  /** e.g. "Visa •• 4242" or "name@okhdfc" */
  displayLabel: string;
  bankName?: string;
  dailyLimit: number;
  status: 'ACTIVE' | 'INACTIVE';
  approvedAt: string;
}

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  currency: 'INR';
  initialCreditGranted: boolean;
  updatedAt: string;
}

export type LedgerReason = 'INITIAL_CREDIT' | 'FUND_REQUEST' | 'PAYMENT' | 'REFUND';

export interface LedgerEntry {
  id: string;
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  balanceAfter: number;
  reason: LedgerReason;
  reference?: string;
  description: string;
  createdAt: string;
}

export interface FundRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  reason: string;
  status: RequestStatus;
  autoApproved: boolean;
  adminNote?: string;
  requestedAt: string;
  autoApproveAt?: string;
  decidedAt?: string;
  decidedBy?: string;
}

export type TransactionStatus = 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';

export interface Transaction {
  id: string;
  paymentId: string;
  sessionId: string;
  userId: string;
  merchantId: string;
  merchantName: string;
  orderId: string;
  description: string;
  amount: number;
  refundedAmount: number;
  currency: 'INR';
  instrumentId: string;
  instrumentLabel: string;
  type: PaymentMethodType;
  status: TransactionStatus;
  failureReason?: string;
  createdAt: string;
}

export type MerchantStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';

export interface Merchant {
  id: string;
  ownerUserId: string;
  ownerName: string;
  ownerEmail: string;
  name: string;
  website: string;
  callbackUrl: string;
  webhookUrl?: string;
  status: MerchantStatus;
  /** Set once keys were generated. */
  apiKey?: string;
  keysGeneratedAt?: string;
  adminNote?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface CreateMerchantInput {
  name: string;
  website: string;
  callbackUrl: string;
  webhookUrl?: string;
}

export interface UpdateMerchantInput {
  callbackUrl?: string;
  webhookUrl?: string;
  website?: string;
}

/** Returned once by POST /merchants/{id}/keys. */
export interface MerchantKeys {
  apiKey: string;
  apiSecret: string;
  webhookSecret: string;
}

export type MerchantDecision = 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type AdminInviteStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export interface AdminInvite {
  id: string;
  email: string;
  invitedBy: string;
  status: AdminInviteStatus;
  createdAt: string;
  expiresAt: string;
  /**
   * Dummy mode only: the invite token, so the UI can show the accept link
   * (there is no email in dummy mode). The real API never returns it.
   */
  token?: string;
}

/** GET /admin-invites/{token} */
export interface AdminInvitePreview {
  email: string;
  invitedBy: string;
  expiresAt: string;
}

/* ---------------- Hosted checkout (gateway /hosted/*) ---------------- */

export type CheckoutSessionStatus = 'CREATED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';

/** GET /hosted/sessions/{id} */
export interface HostedSession {
  id: string;
  merchantId: string;
  merchantName: string;
  amount: number;
  currency: 'INR';
  orderId: string;
  description: string;
  status: CheckoutSessionStatus;
  expiresAt: string;
}

/** GET /hosted/instruments */
export interface HostedInstruments {
  instruments: PaymentInstrument[];
  walletBalance: number;
}

/** POST /hosted/sessions/{id}/pay */
export interface HostedPayResult {
  payment: Transaction;
  /** null on failure */
  redirectUrl: string | null;
}

export type HostedReturnStatus = 'FAILED' | 'CANCELLED';

/* ---------------- Demo store (ShopKart) ---------------- */

export interface DemoProduct {
  id: string;
  name: string;
  price: number;
}

export interface DemoOrder {
  orderId: string;
  sessionId: string;
  checkoutUrl: string;
}

export interface DemoVerifyInput {
  sessionId: string;
  paymentId?: string;
  orderId: string;
  status: string;
  signature: string;
}

export interface DemoVerifyResult {
  valid: boolean;
  status: string;
  payment?: Transaction;
}
