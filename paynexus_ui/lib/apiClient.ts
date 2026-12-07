import type {
  AdminInvite,
  AdminInvitePreview,
  AuthSession,
  CreateMerchantInput,
  CreatePaymentMethodRequest,
  Decision,
  DemoOrder,
  DemoProduct,
  DemoVerifyInput,
  DemoVerifyResult,
  FundRequest,
  HostedInstruments,
  HostedPayResult,
  HostedReturnStatus,
  HostedSession,
  LedgerEntry,
  Merchant,
  MerchantDecision,
  MerchantKeys,
  PaymentInstrument,
  PaymentMethodRequest,
  RequestStatus,
  Transaction,
  UpdateMerchantInput,
  User,
  Wallet,
} from './types';

export interface RegisterInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

export interface AcceptInviteInput {
  fullName: string;
  phone: string;
  password: string;
}

/**
 * Every call the UI makes. Implemented twice: lib/realApi.ts (HTTP against the
 * Spring Boot backend) and lib/dummyApi.ts (in-browser simulation).
 * User-scoped calls never take a userId — the server scopes them by the JWT.
 */
export interface PayNexusApi {
  /* Auth (public) */
  register(input: RegisterInput): Promise<AuthSession>;
  login(email: string, password: string): Promise<AuthSession>;
  verifyEmail(token: string): Promise<{ user: User; emailVerified: boolean }>;
  resendVerification(email: string): Promise<void>;
  me(): Promise<User>;

  /* Payment-method requests & instruments (USER) */
  getMyRequests(): Promise<PaymentMethodRequest[]>;
  createRequest(input: CreatePaymentMethodRequest): Promise<PaymentMethodRequest>;
  getMyInstruments(): Promise<PaymentInstrument[]>;

  /* Wallet (USER) */
  getWallet(): Promise<Wallet>;
  getLedger(): Promise<LedgerEntry[]>;
  getMyFundRequests(): Promise<FundRequest[]>;
  createFundRequest(input: { amount: number; reason: string }): Promise<FundRequest>;

  /* Transactions (USER) */
  getMyTransactions(): Promise<Transaction[]>;

  /* Merchant / developer onboarding (USER) */
  getMyMerchants(): Promise<Merchant[]>;
  createMerchant(input: CreateMerchantInput): Promise<Merchant>;
  updateMerchant(id: string, input: UpdateMerchantInput): Promise<Merchant>;
  generateMerchantKeys(id: string): Promise<MerchantKeys>;

  /* Admin */
  getAllRequests(status?: RequestStatus): Promise<PaymentMethodRequest[]>;
  decideRequest(id: string, decision: Decision, adminNote?: string): Promise<PaymentMethodRequest>;
  getAllFundRequests(status?: RequestStatus): Promise<FundRequest[]>;
  decideFundRequest(id: string, decision: Decision, adminNote?: string): Promise<FundRequest>;
  getAllMerchants(status?: Merchant['status']): Promise<Merchant[]>;
  decideMerchant(id: string, decision: MerchantDecision, adminNote?: string): Promise<Merchant>;
  getAllTransactions(): Promise<Transaction[]>;
  getAllUsers(): Promise<User[]>;
  getAdmins(): Promise<User[]>;
  deactivateAdmin(userId: string): Promise<void>;
  activateAdmin(userId: string): Promise<void>;
  getInvites(): Promise<AdminInvite[]>;
  createInvite(email: string): Promise<AdminInvite>;
  revokeInvite(id: string): Promise<void>;

  /* Admin invites (public) */
  getAdminInvite(token: string): Promise<AdminInvitePreview>;
  acceptAdminInvite(token: string, input: AcceptInviteInput): Promise<AuthSession>;

  /* Demo store — ShopKart (USER) */
  getDemoProducts(): Promise<DemoProduct[]>;
  createDemoOrder(productId: string): Promise<DemoOrder>;
  verifyDemoPayment(input: DemoVerifyInput): Promise<DemoVerifyResult>;

  /* Hosted checkout (gateway /hosted/*) */
  getHostedSession(id: string): Promise<HostedSession>;
  getHostedInstruments(): Promise<HostedInstruments>;
  payHostedSession(id: string, instrumentId: string): Promise<HostedPayResult>;
  returnToMerchant(id: string, status: HostedReturnStatus): Promise<{ redirectUrl: string }>;
}
