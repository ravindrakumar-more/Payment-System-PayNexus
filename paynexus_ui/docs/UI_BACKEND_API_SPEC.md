# PayNexus — UI Backend Service API Spec (Spring Boot)

This is the backend the React UI talks to. It owns users, sessions, payment-method
requests, admin decisions and emails. It **delegates actual payment processing to the
standalone Payment Service** (see `PAYMENT_SERVICE_API_SPEC.md`).

- Base URL: `https://api.paynexus.example.com/api/v1`
- Content type: `application/json` unless stated otherwise
- Auth: `Authorization: Bearer <JWT>` (returned by login/register). Admin-only routes
  require the `ROLE_ADMIN` authority in the JWT.
- Errors use a consistent body:

```json
{ "status": 400, "error": "Bad Request", "message": "Human readable message", "timestamp": "2026-12-07T10:15:00Z" }
```

Error codes: `400` validation, `401` unauthenticated, `403` wrong role/ownership,
`404` not found, `409` conflict (duplicate email / duplicate pending request),
`422` business rule (e.g. card request without verified email).

---

## 1. Auth

### POST /auth/register
Creates an account (role `USER`) and emails the verification link.

Request:
```json
{ "fullName": "Aarav Sharma", "email": "aarav@demo.com", "phone": "+919820011223", "password": "Str0ngPass!" }
```
Validation: `fullName` 3–80 chars; `email` RFC format, unique; `phone` E.164-ish; `password` min 8 chars incl. letter+digit.

Response `201`:
```json
{ "user": { "id": "usr_1001", "fullName": "Aarav Sharma", "email": "aarav@demo.com", "phone": "+919820011223", "role": "USER", "emailVerified": false, "createdAt": "2026-12-07T10:00:00Z" }, "accessToken": "<jwt>" }
```
Side effect: email template **01-email-verification** with token (24h TTL, single-use).

### POST /auth/login
```json
{ "email": "aarav@demo.com", "password": "Str0ngPass!" }
```
Response `200`: same shape as register response. Fails `401` on bad credentials.

### GET /auth/verify-email?token={token}
Marks the account verified (idempotent). Response `200`:
```json
{ "user": { "...": "..." }, "emailVerified": true }
```
Side effect: email template **08-welcome**. Invalid/expired token → `400`.

### POST /auth/resend-verification
```json
{ "email": "aarav@demo.com" }
```
Response `204`. Always succeeds (no account enumeration).

### POST /auth/refresh → rotates access token. **POST /auth/logout** → `204`, invalidates refresh token.

---

## 2. Payment method requests (user)

### GET /requests — current user's requests
Response `200`: array of `PaymentMethodRequest`:
```json
{
  "id": "req_2001", "userId": "usr_1001", "userName": "Aarav Sharma", "userEmail": "aarav@demo.com",
  "type": "CREDIT_CARD",
  "cardNumberMasked": "4532 **** **** 4242",
  "cardHolderName": "Aarav Sharma", "expiryMonth": "09", "expiryYear": "2029",
  "bankName": "HDFC Bank", "dailyLimit": 100000,
  "status": "APPROVED", "adminNote": null,
  "requestedAt": "2026-11-12T10:00:00Z", "decidedAt": "2026-11-13T10:00:00Z", "decidedBy": "Platform Admin"
}
```
> Note: full card number / CVV are **never** returned by any read API; store encrypted
> (AES-256) or tokenize via the payment service.

### POST /requests
```json
{
  "type": "CREDIT_CARD",
  "cardHolderName": "Aarav Sharma",
  "cardNumber": "4532889910424242",
  "expiryMonth": "09", "expiryYear": "2029", "cvv": "123",
  "upiId": null, "bankName": "HDFC Bank", "dailyLimit": 100000
}
```
Business rules:
- `type` ∈ `CREDIT_CARD | DEBIT_CARD | UPI`
- **Credit/Debit card requests require `emailVerified == true`** → else `422`
- UPI: `upiId` must match `^[\w.\-]{2,}@[a-zA-Z]{2,}$`; card fields must be null
- Cards: 16-digit number (Luhn check), valid future expiry, CVV 3–4 digits
- Max 1 `PENDING` request per type per user → `409`

Response `201` = request object with `status: "PENDING"`.
Side effects: email **02-request-received** to user, **07-admin-new-request** to admins.

### GET /instruments — approved, payable methods of the current user
```json
[
  { "id": "ins_3001", "requestId": "req_2001", "type": "CREDIT_CARD",
    "displayLabel": "Visa •• 4242", "bankName": "HDFC Bank", "dailyLimit": 100000, "approvedAt": "2026-11-13T10:00:00Z" }
]
```

### GET /transactions — current user's transactions (newest first), paginated `?page=0&size=20`.

---

## 3. Admin

All admin routes require `ROLE_ADMIN`.

### GET /admin/requests
Optional filters `?status=PENDING&type=CREDIT_CARD&page=0&size=20`.
Returns all requests (same shape as user view, plus `userId`/`userEmail`).

### POST /admin/requests/{requestId}/decision
```json
{ "decision": "APPROVED", "adminNote": "Approved after KYC check" }
```
Rules:
- `decision` ∈ `APPROVED | REJECTED`; `adminNote` **required** when `REJECTED` → `422`
- Request must currently be `PENDING` → else `409`
- On `APPROVED`: creates a `PaymentInstrument` row (masked label built server-side)
  and calls the Payment Service `POST /internal/instruments` to register it there too.

Response `200` = updated request.
Side effects: email **03-request-approved** or **04-request-rejected** to the user.

### GET /admin/transactions — all transactions, filterable by `status`, `merchantId`, date range.

---

## 4. Emails (service contract)

Send via Spring `JavaMailSender` + templates in `/emailTemplates`. Required config:
`spring.mail.*`, `app.email.from`, `app.base-url` (used to build
`{{DASHBOARD_URL}}`, `{{VERIFICATION_URL}}`, `{{ADMIN_CONSOLE_URL}}`, `{{RECEIPT_URL}}`,
`{{RETRY_URL}}`).

---

## 5. Suggested data model (JPA)

- `users(id, full_name, email UNIQUE, phone, password_hash, role, email_verified, verification_token, verification_expires_at, created_at)`
- `payment_method_requests(id, user_id FK, type, card_number_enc, card_last4, card_holder, expiry_month, expiry_year, cvv_enc, upi_id, bank_name, daily_limit, status, admin_note, requested_at, decided_at, decided_by)`
- `payment_instruments(id, request_id FK, user_id FK, type, display_label, bank_name, daily_limit, approved_at)`
- `transactions(id, payment_id, user_id, merchant_id, merchant_name, order_id, description, amount, currency, instrument_id, type, status, failure_reason, created_at)`

Enable Spring Method Security (`@PreAuthorize("hasRole('ADMIN')")`) on admin routes and
scope every user query by `currentUser.id` — never trust a `userId` from the client.
