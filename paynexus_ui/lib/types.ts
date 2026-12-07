export type PaymentMethodType = 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI';

export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type TransactionStatus =
  | 'CREATED'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'REFUNDED';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'USER' | 'ADMIN';
  emailVerified: boolean;
  verificationToken?: string;
  createdAt: string;
}

export interface PaymentMethodRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  type: PaymentMethodType;
  /* Card / UPI details captured at request time */
  cardNumber?: string;
  cardHolderName?: string;
  expiryMonth?: string;
  expiryYear?: string;
  cvv?: string;
  upiId?: string;
  bankName?: string;
  dailyLimit: number;
  status: RequestStatus;
  adminNote?: string;
  requestedAt: string;
  decidedAt?: string;
  decidedBy?: string;
}

/** An APPROVED instrument the user can pay with. */
export interface PaymentInstrument {
  id: string;
  requestId: string;
  userId: string;
  type: PaymentMethodType;
  /** e.g. "Visa •• 4242" or "name@upi" */
  displayLabel: string;
  bankName?: string;
  dailyLimit: number;
  approvedAt: string;
}

export interface PaymentIntent {
  paymentId: string;
  amount: number;
  currency: string;
  merchantId: string;
  merchantName: string;
  status: TransactionStatus;
  instrumentId?: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  paymentId: string;
  userId: string;
  merchantId: string;
  merchantName: string;
  orderId: string;
  description: string;
  amount: number;
  currency: string;
  instrumentId: string;
  instrumentLabel: string;
  type: PaymentMethodType;
  status: TransactionStatus;
  failureReason?: string;
  createdAt: string;
}

export const DUMMY_FLAG = process.env.NEXT_PUBLIC_DUMMY_DATA !== 'false';
