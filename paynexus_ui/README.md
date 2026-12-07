# PayNexus UI

Next.js 13 (app router) + Tailwind + shadcn/ui front end for **PayNexus**, a Razorpay/Stripe-style
demo payment platform. It talks to the Spring Boot backend in `../paynexus-api`:

| Surface | Base URL (default) | Contract |
|---|---|---|
| Platform API (users, admins, wallet, merchants, demo store) | `http://localhost:8080/api/v1` | [`docs/api/UI_BACKEND_API.md`](../docs/api/UI_BACKEND_API.md) |
| Payment gateway (UI uses only `/hosted/*`) | `http://localhost:8080/gateway/v1` | [`docs/api/PAYMENT_GATEWAY_API.md`](../docs/api/PAYMENT_GATEWAY_API.md) |

## Two modes

| `NEXT_PUBLIC_DUMMY_DATA` | Behaviour |
|---|---|
| `true` (default) | Everything is simulated in the browser (`lib/dummyApi.ts` + `lib/dummyStore.ts`, stored in `localStorage` under `paynexus_db_v2`). No backend needed. The header shows **DUMMY DATA MODE**. |
| `false` | Real HTTP calls with `Authorization: Bearer <JWT>` (`lib/realApi.ts`). The header shows **LIVE API**. A `401` clears the session and sends you to `/login?next=…`. |

Every call goes through `lib/api.ts`, which picks one of the two implementations of the same
`PayNexusApi` interface (`lib/apiClient.ts`). The dummy implementation mirrors the backend's business
rules (validation, error messages, wallet credit, fund-request auto-approval, payment simulation) so
the UI behaves the same in both modes.

```bash
cp .env.example .env.local   # optional — documents the three env vars
npm ci
npm run dev          # dummy mode (default)
npm run dev:dummy    # explicit dummy mode
npm run dev:live     # live API (start paynexus-api on :8080 first)
npm run build        # production build (output: 'standalone')
npm run typecheck
```

`NEXT_PUBLIC_*` values are inlined at build time — rebuild after changing them. In live mode the backend
must allow CORS from the UI origin.

## Demo accounts

Seeded in dummy mode, and by the backend's dev seed (`paynexus.seed.demo-data=true`):

| Role | Email | Password | Notes |
|---|---|---|---|
| User | `demo@paynexus.com` | `NEXT_PUBLIC_DEMO_PASSWORD` | Aarav Sharma — verified, approved Visa •• 4242 + UPI `aarav@okhdfc`, funded wallet |
| Admin | `admin@paynexus.com` | `NEXT_PUBLIC_DEMO_PASSWORD` | Owns the ShopKart demo merchant (`mrc_shopkart`) |

The login page has **Fill user demo** / **Fill admin demo** buttons. Dummy mode also seeds
`priya@paynexus.com` (pending debit card, pending merchant application) and `rahul@paynexus.com`
(unverified, token `demo-verify-token-rahul`), all with the same password. Use **Reset demo data** in
the user menu to reseed.

## Pages

| Route | What it does |
|---|---|
| `/` | Landing page |
| `/register`, `/login` | Auth. Both honour `?next=` (relative paths only). Register continues to `/verify-email` |
| `/verify-email` | Reads `?token=` from the email link and verifies automatically. Dummy mode prefills the token |
| `/dashboard` | Payment methods, requests (masked cards), **Wallet** (balance, ledger, fund requests), transactions, **Developer / API** (merchant applications, API keys, integration snippet) |
| `/admin` | Admin console. Shows an inline admin sign-in when you aren't an admin. Tabs: payment requests, fund requests, merchants, transactions, users, admins & invites |
| `/admin/accept-invite?token=` | Accept an admin invite (dummy mode shows the link in the Admins tab because no email is sent) |
| `/checkout` | ShopKart demo store: `POST /demo-store/orders` → redirect to the hosted checkout |
| `/pay?session=cks_…` | Hosted checkout: sign in, pick an instrument, pay; success redirects to the merchant's callback URL |
| `/checkout/result` | ShopKart's callback: verifies the redirect signature via `POST /demo-store/verify` |

## Business rules (mirrored by dummy mode)

- Card requests need a verified email; card numbers must be 16 digits and pass Luhn (test: `4242 4242 4242 4242`).
  Only masked numbers (`4532 **** **** 4242`) are ever returned.
- The first approved payment method credits the wallet with **₹50,000**.
- Fund requests: ₹100–₹1,00,000, one pending at a time, auto-approved after **1 hour** if no admin decides
  (dummy mode applies this lazily whenever data is read — see `FUND_AUTO_APPROVE_AFTER_MS` in `lib/config.ts`).
- Payments: session must be `CREATED` and unexpired (30 min); instrument must be yours and `ACTIVE`; the
  instrument's daily limit applies; **amounts ending in 01 (e.g. ₹1,001) are declined**; the wallet must cover
  the amount. Success debits the wallet.
- Dummy-mode redirect signatures are a deterministic stand-in for the backend's HMAC-SHA256.

## Email templates

`emailTemplates/` holds branded, email-client-safe HTML templates (verification, request received/approved/
rejected, payment receipt/failure, admin notification, welcome). See `emailTemplates/README.md`.
