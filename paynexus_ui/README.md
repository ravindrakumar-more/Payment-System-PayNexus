# PayNexus — Payments Platform (Learning / Testing)

A Stripe/Razorpay-style payments platform with three parts:

1. **UI (this app)** — React / Next.js + Tailwind + shadcn/ui. Register, verify email,
   request Credit Card / Debit Card / UPI, admin approve-reject, and a merchant checkout.
2. **UI Backend Service** — Spring Boot, spec in `docs/UI_BACKEND_API_SPEC.md`.
3. **Payment Service API** — standalone, merchant-facing, spec in
   `docs/PAYMENT_SERVICE_API_SPEC.md` (any e-commerce system can integrate it).

## Dummy data mode (default: ON)

`NEXT_PUBLIC_DUMMY_DATA=true` (default) makes the whole UI fully working **without any
backend** — data is seeded and stored in your browser.

Demo accounts (dummy mode): `aarav@demo.com` (user, has approved cards + transactions)
and `admin@demo.com` (admin console). Any new registration works too — the verification
token is auto-filled on the verify screen.

To wire the real backends later:

```bash
NEXT_PUBLIC_DUMMY_DATA=false
NEXT_PUBLIC_API_BASE_URL=https://api.paynexus.example.com/api/v1
NEXT_PUBLIC_PAYMENT_API_BASE_URL=https://payments.paynexus.example.com/api/v1
```

Every call in `lib/api.ts` already has the real endpoint mapped — see the docs folder
for request/response shapes.

## Email templates

`emailTemplates/` holds branded (blue/orange), email-client-safe HTML templates for:
verification, request received, approved, rejected, payment receipt, payment failed,
admin notification, and welcome. See `emailTemplates/README.md`.

## Flows

- **User**: register → verify email → request card/UPI (cards require verified email) →
  wait for approval → pay at the demo checkout → see receipt + history.
- **Admin**: sign in as admin → review pending requests → approve (method becomes
  payable) or reject (with mandatory reason) → user is emailed.
- **Merchant checkout**: `app/checkout` mimics an e-commerce store using the Payment
  Service — pick an order, pay with an approved instrument, get a success/failure screen.
  Demo rule: amounts ending in `.01` fail so both paths are testable.
