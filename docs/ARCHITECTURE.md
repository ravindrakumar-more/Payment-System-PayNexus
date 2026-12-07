# PayNexus architecture

## 1. Shape

PayNexus is a single Spring Boot application, `paynexus-api`, structured as a **Spring Modulith**. Each
top-level package is an application module with an explicit public API. `ModularityTests` checks the
boundaries on every build and writes C4/PlantUML diagrams to `paynexus-api/target/spring-modulith-docs`.

| Module | Responsibility | Public API (base package) | Depends on |
|---|---|---|---|
| `shared` (open) | ids, `ApiException` + error handler, AES-GCM `FieldEncryptor`, HMAC `Hashing`, security filter chain, JWT `TokenService`, `AssignedIdEntity` | all | — |
| `identity` | users, register/login, email verification, `/auth/me`, admin user list | `UserAccounts`, `UserView`, `AuthSession`, events `VerificationEmailRequested`, `EmailVerified` | shared |
| `adminmgmt` | default-admin bootstrap, admin invites (one-time link), activate/deactivate admins | event `AdminInvited` | identity |
| `onboarding` | card/UPI requests, Luhn and expiry validation, admin decisions, instruments, optional auto-approval | `InstrumentCatalog`, `InstrumentView`, `PaymentMethodType`, events `PaymentMethodRequested/Approved/Rejected` | identity |
| `wallet` | one wallet per user, immutable ledger, ₹50k first-approval credit, fund requests + auto-approval | `WalletOperations`, `LedgerReason`, events `WalletCredited`, `FundRequestCreated/Rejected` | identity, onboarding (events) |
| `gateway` | merchant onboarding and API keys, checkout sessions, hosted-checkout payments, signed callbacks, refunds, webhook outbox, transaction history | `CheckoutSessions`, `SessionView`, `PaymentView`, `CreateSessionCommand`, events `PaymentCompleted`, `RefundProcessed`, `MerchantApplied`, `MerchantStatusChanged` | identity, onboarding, wallet |
| `demostore` | built-in merchant "ShopKart" that integrates the gateway like an external shop | — | gateway |
| `notification` | every email, driven by events | — | all event publishers |

Cross-module reactions such as emails or the wallet credit happen through events. They are delivered after commit,
asynchronously, by `@ApplicationModuleListener`, and recorded in Modulith's `event_publication` table, so
undelivered events are re-published on restart.

## 2. Key flows

### User onboarding

```
register ──▶ VerificationEmailRequested ──▶ email 01 (link /verify-email?token=…)
verify   ──▶ EmailVerified ──▶ welcome email
POST /requests (card requires verified email; PAN encrypted, CVV discarded)
   ──▶ PaymentMethodRequested ──▶ email to user + all admins
admin decision ──▶ PaymentMethodApproved ──▶ instrument ACTIVE
                                         ──▶ wallet: first approval credits ₹50,000 (WalletCredited ──▶ email)
```

### Fund request with auto-approval

`POST /wallet/fund-requests` stores `autoApproveAt = now + paynexus.wallet.fund-request.auto-approve-after`
(default 1h). An admin can approve or reject it. `FundRequestAutoApprovalJob` runs every
`check-interval` and approves overdue requests with `autoApproved=true`. Optimistic locking makes an admin
decision and the job racing on the same request safe: the loser gets a conflict and skips.

### Merchant integration (gateway)

```
merchant server ── POST /gateway/v1/checkout/sessions (API key+secret, Idempotency-Key) ──▶ {checkoutUrl}
customer ── checkoutUrl = UI /pay?session=cks_… ── signs in ── picks instrument
UI ── POST /gateway/v1/hosted/sessions/{id}/pay (user JWT)
        lock session ▸ check status/expiry ▸ instrument owner+ACTIVE ▸ issuer simulation (…01 declines)
        ▸ daily limit ▸ wallet.tryDebit (row lock) ▸ payment row ▸ webhook outbox row ▸ PaymentCompleted
     ◀── {payment, redirectUrl}
SUCCESS ─▶ browser → callbackUrl?paynexus_session_id&paynexus_payment_id&paynexus_order_id&status&paynexus_signature
FAILED  ─▶ retry with another method, or POST /hosted/sessions/{id}/return → signed FAILED/CANCELLED redirect
merchant ── verifies HMAC(webhookSecret, session|payment|order|status) ── GET /gateway/v1/payments/{id}
webhook dispatcher ── POST webhookUrl with X-PayNexus-Signature: t=…,v1=HMAC(t.body) (retries with backoff)
```

Refunds (`POST /gateway/v1/payments/{id}/refunds`) lock the payment, check the refundable amount, credit the
wallet, and emit a `refund.processed` webhook and an email.

### Admin management

The first admin is created at startup from `PAYNEXUS_BOOTSTRAP_ADMIN_*`. Admins invite others by email
(`/admin/accept-invite?token=…`, valid 72h, single-use, only the SHA-256 is stored). An admin can't deactivate
themselves or the last active admin. Deactivated accounts can't sign in.

## 3. Data model (PostgreSQL, Flyway `V1`–`V6`)

`users` · `admin_invites` · `payment_method_requests` · `payment_instruments` · `wallets` (balance ≥ 0 check) ·
`wallet_ledger` (append-only, `balance_after`) · `fund_requests` · `merchants` · `checkout_sessions`
(unique `(merchant_id, order_id)` and `(merchant_id, idempotency_key)`) · `payments` · `refunds` ·
`webhook_deliveries` (outbox) · `event_publication` (Modulith).

IDs are prefixed random strings (`usr_`, `req_`, `ins_`, `wal_`, `led_`, `fnd_`, `inv_`, `mrc_`, `cks_`, `pay_`,
`rfd_`, `evt_`). Money is `numeric(19,2)` ↔ `BigDecimal`.

## 4. Security model

| Caller | Auth | Paths |
|---|---|---|
| User / admin | HS256 JWT (`sub`, `role`, `email`, `name`), 12h | `/api/v1/**`, `/api/v1/admin/**` (ADMIN) |
| Customer on hosted checkout | same JWT | `/gateway/v1/hosted/**` (session summary is public) |
| Merchant server | `X-API-KEY` + `X-API-SECRET` (SHA-256 compared in constant time) | `/gateway/v1/**` |

- Passwords use the delegating encoder (bcrypt). Verification and invite tokens are stored as SHA-256 only.
- PAN is AES-256-GCM encrypted, the CVV is never stored, and only masked labels leave the onboarding module.
- Webhook secrets are encrypted at rest (they're needed to sign). API secrets are hashed and shown once.
- Other tenants' objects return 404. Callback URL overrides must stay on the registered host (no open redirect).
- CORS is restricted to `PAYNEXUS_CORS_ALLOWED_ORIGINS`.
- Secrets have no defaults anywhere, and startup fails fast if any are missing (see `.claude/policies/secrets.md`).

## 5. Known simplifications (demo scope)

- The wallet is the funding source for every instrument type. No real card network or UPI rails.
- Issuer decisions are simulated (amounts ending in `01` are declined).
- The webhook dispatcher and schedulers assume a single instance. For more than one instance, add ShedLock or
  `SELECT … FOR UPDATE SKIP LOCKED`.
- No refresh tokens: the JWT lives 12h and logout is client-side.
