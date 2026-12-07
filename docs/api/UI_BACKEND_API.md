# PayNexus — Platform API (used by the PayNexus UI)

The Spring Boot Modulith app (`paynexus-api`) serves two API surfaces from one process:

| Surface | Base path | Who calls it | Auth |
|---|---|---|---|
| **Platform API** (this doc) | `/api/v1` | PayNexus UI (users + admins) | `Authorization: Bearer <JWT>` |
| **Payment Gateway API** | `/gateway/v1` | Merchants / e-commerce backends + hosted checkout | API key + secret, or user JWT for hosted checkout. See [PAYMENT_GATEWAY_API.md](PAYMENT_GATEWAY_API.md) |

Local: `http://localhost:8080/api/v1` · Swagger UI: `http://localhost:8080/swagger-ui.html`

## Conventions

- JSON in/out. Money is a decimal number in **major units** (₹ rupees, 2 decimals). Currency is always `INR`.
- Timestamps are ISO-8601 UTC strings (`2026-12-07T10:15:00Z`).
- IDs are prefixed strings: `usr_`, `req_`, `ins_`, `wal_`, `led_`, `fnd_`, `inv_`, `mrc_`, `cks_`, `pay_`, `rfd_`.
- The server **never trusts a `userId` from the client**. Every user endpoint is scoped to the JWT subject.
- Errors share one shape:

```json
{ "status": 409, "error": "Conflict", "code": "duplicate_pending_request",
  "message": "You already have a pending request for this payment method.",
  "timestamp": "2026-12-07T10:15:00Z", "fieldErrors": { "email": "must be a well-formed email address" } }
```

Status codes: `400` validation · `401` unauthenticated · `403` wrong role · `404` not found ·
`409` conflict/duplicate · `422` business-rule violation.

### Shared types

```ts
type Role = 'USER' | 'ADMIN';
type PaymentMethodType = 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI';
type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface User { id: string; fullName: string; email: string; phone: string; role: Role;
  emailVerified: boolean; active: boolean; createdAt: string; }

interface AuthSession { user: User; accessToken: string; expiresAt: string; }

interface PaymentMethodRequest { id: string; userId: string; userName: string; userEmail: string;
  type: PaymentMethodType;
  cardHolderName?: string; cardLast4?: string; cardNumberMasked?: string;   // "4532 **** **** 4242"
  expiryMonth?: string; expiryYear?: string; upiId?: string;
  bankName?: string; dailyLimit: number; status: RequestStatus;
  adminNote?: string; autoApproved: boolean;
  requestedAt: string; decidedAt?: string; decidedBy?: string; }

interface PaymentInstrument { id: string; requestId: string; userId: string; type: PaymentMethodType;
  displayLabel: string;            // "Visa •• 4242" | "name@okhdfc"
  bankName?: string; dailyLimit: number; status: 'ACTIVE' | 'INACTIVE'; approvedAt: string; }

interface Wallet { id: string; userId: string; balance: number; currency: 'INR';
  initialCreditGranted: boolean; updatedAt: string; }

interface LedgerEntry { id: string; type: 'CREDIT' | 'DEBIT'; amount: number; balanceAfter: number;
  reason: 'INITIAL_CREDIT' | 'FUND_REQUEST' | 'PAYMENT' | 'REFUND';
  reference?: string; description: string; createdAt: string; }

interface FundRequest { id: string; userId: string; userName: string; userEmail: string;
  amount: number; reason: string; status: RequestStatus; autoApproved: boolean;
  adminNote?: string; requestedAt: string; autoApproveAt?: string; decidedAt?: string; decidedBy?: string; }

interface Transaction { id: string; paymentId: string; sessionId: string; userId: string;
  merchantId: string; merchantName: string; orderId: string; description: string;
  amount: number; refundedAmount: number; currency: 'INR';
  instrumentId: string; instrumentLabel: string; type: PaymentMethodType;
  status: 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
  failureReason?: string; createdAt: string; }

interface Merchant { id: string; ownerUserId: string; ownerName: string; ownerEmail: string;
  name: string; website: string; callbackUrl: string; webhookUrl?: string;
  status: 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  apiKey?: string;            // set once keys were generated
  keysGeneratedAt?: string; adminNote?: string; createdAt: string; decidedAt?: string; }

interface AdminInvite { id: string; email: string; invitedBy: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED'; createdAt: string; expiresAt: string; }
```

---

## 1. Auth (public)

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `{fullName, email, phone, password}` | `201 AuthSession`. Emails a verification link |
| POST | `/auth/login` | `{email, password}` | `200 AuthSession`. `401` bad credentials or deactivated account |
| GET | `/auth/verify-email?token=` | | `200 {user: User, emailVerified: true}`. `400` invalid or expired. Sends a welcome email |
| POST | `/auth/resend-verification` | `{email}` | `204`. Always succeeds, so it can't be used to discover accounts |
| GET | `/auth/me` | | `200 User` (needs a JWT) |

Validation: `fullName` 3–80 chars. `email` must be valid and unique (`409`). `phone` must match `^\+?[0-9 \-]{8,20}$`.
`password` needs at least 8 chars with a letter and a digit.

The verification link is `{UI_BASE_URL}/verify-email?token=...` and is valid for 24h (`paynexus.identity.verification-ttl`).

## 2. Payment-method requests & instruments (role USER)

| Method | Path | Notes |
|---|---|---|
| GET | `/requests` | The current user's requests, newest first |
| POST | `/requests` | `{type, cardHolderName?, cardNumber?, expiryMonth?, expiryYear?, cvv?, upiId?, bankName, dailyLimit}` → `201 PaymentMethodRequest` |
| GET | `/instruments` | The current user's ACTIVE instruments |

Rules:
- **Card requests need a verified email** (`422 email_not_verified`).
- Cards: the number must be 16 digits and pass the **Luhn** check. Expiry must be in the future and the CVV must be 3–4 digits. The full number and CVV are stored AES-GCM encrypted and are **never returned**.
- UPI: `upiId` must match `^[\w.\-]{2,}@[a-zA-Z]{2,}$`, and card fields are ignored.
- `dailyLimit` must be between 500 and 1,000,000.
- A user can have at most one `PENDING` request per type (`409 duplicate_pending_request`).
- Side effects: emails "request received" to the user and "new request" to every active admin.

## 3. Wallet (role USER)

Each user has **one wallet**. When the user's **first** payment method is approved, the wallet gets
**₹50,000** (`paynexus.wallet.initial-credit`). Every payment through the gateway debits the wallet,
and refunds credit it back.

| Method | Path | Notes |
|---|---|---|
| GET | `/wallet` | `Wallet`. A zero-balance wallet is created on first access |
| GET | `/wallet/ledger` | `LedgerEntry[]`, newest first |
| GET | `/wallet/fund-requests` | The user's `FundRequest[]` |
| POST | `/wallet/fund-requests` | `{amount, reason}` → `201 FundRequest` |

Fund request rules:
- The initial credit must already be granted, meaning one method is approved (`422 wallet_not_activated`).
- `amount` must be between 100 and `paynexus.wallet.fund-request.max-amount` (default 100,000).
- A user can have only one PENDING fund request at a time (`409`).
- **Auto-approval**: if no admin decides within `paynexus.wallet.fund-request.auto-approve-after` (default `PT1H`),
  the scheduler approves the request with `autoApproved=true` and `decidedBy="System (auto-approval)"`.
  Turn this off with `paynexus.wallet.fund-request.auto-approve-enabled=false`.

## 4. Transactions (role USER)

`GET /transactions` returns the current user's gateway payments (`Transaction[]`), newest first.

## 5. Merchant / developer onboarding (role USER)

A user who wants to accept payments applies for API access. An admin approves the application, and then the
user generates API keys.

| Method | Path | Notes |
|---|---|---|
| GET | `/merchants` | The current user's merchant accounts |
| POST | `/merchants` | `{name, website, callbackUrl, webhookUrl?}` → `201 Merchant (PENDING)`. Needs a verified email (`422`) |
| PATCH | `/merchants/{id}` | `{callbackUrl?, webhookUrl?, website?}` → `Merchant` |
| POST | `/merchants/{id}/keys` | ACTIVE only. Generates or rotates keys → `{apiKey, apiSecret, webhookSecret}`. **The secrets are shown once** |

`callbackUrl` and `webhookUrl` must be absolute `http(s)` URLs. The callback URL is where hosted checkout
redirects the customer after a payment. A checkout session can override it, but only with a URL on the **same host**.

## 6. Admin (role ADMIN)

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/requests?status=` | All payment-method requests |
| POST | `/admin/requests/{id}/decision` | `{decision: 'APPROVED'\|'REJECTED', adminNote?}`. `adminNote` is required when rejecting (`422`). The request must be PENDING (`409`). Approving creates an instrument, credits the wallet the first time, and emails the user |
| GET | `/admin/fund-requests?status=` | All fund requests |
| POST | `/admin/fund-requests/{id}/decision` | Same body and rules as above |
| GET | `/admin/merchants?status=` | All merchant applications |
| POST | `/admin/merchants/{id}/decision` | `{decision: 'APPROVED'\|'REJECTED'\|'SUSPENDED', adminNote?}` |
| GET | `/admin/transactions` | All payments |
| GET | `/admin/users` | All users |

### Admin management (module `adminmgmt`)

The first admin is **seeded at startup** from `paynexus.bootstrap.admin.*`
(email `PAYNEXUS_BOOTSTRAP_ADMIN_EMAIL`, default `admin@paynexus.com`; password `PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD`, which is required and has no default). Admins then onboard other admins from the UI.

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/admins` | All admin users |
| POST | `/admin/admins/{userId}/deactivate` | You can't deactivate yourself or the last active admin (`422`) |
| POST | `/admin/admins/{userId}/activate` | |
| GET | `/admin/invites` | `AdminInvite[]` |
| POST | `/admin/invites` | `{email}` → `201 AdminInvite`. Emails `{UI_BASE_URL}/admin/accept-invite?token=...` (valid 72h) |
| DELETE | `/admin/invites/{id}` | Revoke → `204` |

Public (no JWT):

| Method | Path | Notes |
|---|---|---|
| GET | `/admin-invites/{token}` | `{email, invitedBy, expiresAt}`. `404` if the invite is invalid, used, or expired |
| POST | `/admin-invites/{token}/accept` | `{fullName, phone, password}` → `201 AuthSession`. The account is an ADMIN with a verified email |

## 7. Demo store (role USER)

This is a tiny built-in merchant ("ShopKart") that runs the full gateway flow from inside PayNexus:

| Method | Path | Notes |
|---|---|---|
| GET | `/demo-store/products` | `[{id, name, price}]` |
| POST | `/demo-store/orders` | `{productId}` → `{orderId, sessionId, checkoutUrl}`. A checkout session is created server-side with ShopKart's credentials, and its `callbackUrl` is `{UI_BASE_URL}/checkout/result` |
| POST | `/demo-store/verify` | `{sessionId, paymentId?, orderId, status, signature}` → `{valid: boolean, status, payment?: Transaction}`. This is how a merchant backend verifies the redirect signature |

## 8. Emails

Mail goes through `JavaMailSender`. In docker-compose, **Mailpit** catches every email at http://localhost:8025.

| Event | Template |
|---|---|
| Registered | 01 verification |
| Request submitted | 02 to the user, 07 to admins |
| Request approved / rejected | 03 / 04 |
| Payment success / failed | 05 / 06 |
| Email verified | 08 welcome |
| Admin invited | 09 admin invite |
| Wallet credited (initial or fund request) | 10 wallet credited |
| Fund request rejected | 11 notice |
| Merchant approved / rejected | 11 notice |
