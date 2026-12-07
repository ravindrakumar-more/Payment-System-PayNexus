# PayNexus — Payment Service API Spec (public, merchant-facing)

A standalone service, separate from the UI backend. **Any e-commerce system (like your
existing service) integrates with this API the same way it would integrate Razorpay or
Stripe.** The UI-backend is just one more consumer of it.

- Base URL: `https://payments.paynexus.example.com/api/v1`
- Auth: API key + secret pair, sent as headers:
  - `X-API-KEY: pk_live_xxx` (merchant id, public)
  - `X-API-SECRET: sk_live_xxx` (secret; for server-to-server calls only)
  - Browser-facing checkout endpoints accept a short-lived **checkout token** instead
    (`Authorization: Bearer <checkout_token>`) so the secret never reaches the browser.
- Idempotency: send `Idempotency-Key: <uuid>` on any POST; replays return the original
  response.
- Errors: `{ "code": "payment_declined", "message": "...", "paymentId": "pay_..." }`
  with codes: `invalid_request`, `unauthorized`, `instrument_not_found`,
  `instrument_inactive`, `limit_exceeded`, `payment_declined`, `duplicate_order`.

---

## 1. Merchants (admin / onboarding)

### POST /merchants
```json
{ "name": "ShopKart", "webhookUrl": "https://shopkart.example.com/webhooks/paynexus", "settlementAccount": "ACC-8891" }
```
Response `201`:
```json
{ "merchantId": "mrc_shopkart", "apiKey": "pk_live_xxx", "apiSecret": "sk_live_xxx", "status": "ACTIVE" }
```
`GET /merchants/{id}`, `POST /merchants/{id}/rotate-keys` (returns a new secret pair),
`PATCH /merchants/{id}` (status, webhook URL).

---

## 2. Checkout (browser flow — Razorpay/Stripe style)

### POST /checkout/sessions  (server-to-server, API key auth)
Merchant creates a session from its backend just before showing the payment UI.

```json
{
  "amount": 2499,
  "currency": "INR",
  "orderId": "ORD-88121",
  "description": "Order ORD-88121 — Electronics",
  "userId": "usr_1001",
  "redirectUrl": "https://shopkart.example.com/order/88121",
  "metadata": { "cartId": "c_77" }
}
```
Rules: `amount` integer paise or major units (minor-unit flag in merchant config),
`orderId` unique per merchant (`409 duplicate_order` otherwise).

Response `201`:
```json
{
  "checkoutSessionId": "cks_a1b2c3",
  "checkoutToken": "<short-lived jwt, 15 min>",
  "amount": 2499, "currency": "INR",
  "status": "CREATED"
}
```

### GET /checkout/instruments  (browser, checkout token)
Lists the user's **approved** instruments registered by the UI-backend.
```json
{ "instruments": [ { "id": "ins_3001", "type": "CREDIT_CARD", "displayLabel": "Visa •• 4242", "bankName": "HDFC Bank", "dailyLimit": 100000 } ] }
```

### POST /payments  (browser, checkout token)
Executes the payment with a chosen instrument.

```json
{
  "checkoutSessionId": "cks_a1b2c3",
  "instrumentId": "ins_3001",
  "cvv": "123",
  "upiPinRef": null
}
```
Processing model (for the learning build this is simulated):
1. Validate instrument belongs to the user and is active
2. Check remaining daily limit → `limit_exceeded`
3. Simulate bank/issuer decision (in dummy mode: amounts ending in `.01` decline)
4. Persist transaction, return final state, fire webhook

Response `201`:
```json
{
  "paymentId": "pay_90001",
  "status": "SUCCESS",
  "amount": 2499, "currency": "INR",
  "orderId": "ORD-88121",
  "merchantId": "mrc_shopkart",
  "instrument": { "id": "ins_3001", "displayLabel": "Visa •• 4242", "type": "CREDIT_CARD" },
  "failureReason": null,
  "createdAt": "2026-12-07T10:15:00Z"
}
```
Possible final `status`: `SUCCESS`, `FAILED`, `PROCESSING` (async UPI — poll or use webhook).

---

## 3. Payments (server-to-server)

### GET /payments/{paymentId} — current state (auth: API key of the owning merchant)
### GET /payments?orderId=ORD-88121 — lookup by merchant order id
### POST /payments/{paymentId}/refund
```json
{ "amount": 2499, "reason": "Order cancelled" }
```
Response `201` with the transaction `status: "REFUNDED"` (or a `refundId` for partials).

---

## 4. Webhooks

Fire on `payment.success`, `payment.failed`, `payment.refunded` to the merchant's
`webhookUrl`. POST with headers:

```
X-PayNexus-Signature: t=1765102500,v1=<hmac_sha256(timestamp + '.' + body, webhookSecret)>
```
Verify the HMAC with your webhook secret, allow ±5 min clock skew, respond `2xx` within
5 s (retries with backoff otherwise). Body example:

```json
{
  "event": "payment.success",
  "paymentId": "pay_90001",
  "orderId": "ORD-88121",
  "amount": 2499,
  "currency": "INR",
  "status": "SUCCESS",
  "createdAt": "2026-12-07T10:15:00Z"
}
```

---

## 5. Internal endpoints (UI-backend only, network-restricted)

### POST /internal/instruments — register an instrument after admin approval
```json
{ "instrumentId": "ins_3001", "userId": "usr_1001", "type": "CREDIT_CARD",
  "displayLabel": "Visa •• 4242", "bankName": "HDFC Bank", "dailyLimit": 100000, "status": "ACTIVE" }
```
### PATCH /internal/instruments/{instrumentId} — deactivate on rejection/suspension
`{ "status": "INACTIVE" }`

---

## 6. Integration quick-start (for your existing e-commerce service)

```
1. POST /checkout/sessions        → get checkoutToken
2. Show PayNexus checkout UI      → user picks instrument, POST /payments fires
3. Handle redirect / webhook      → verify signature → fulfil the order
```

## 7. Suggested data model

- `merchants(id, name, api_key, api_secret_hash, webhook_url, webhook_secret, status)`
- `checkout_sessions(id, merchant_id, user_id, amount, currency, order_id, status, expires_at)`
- `instruments(id, user_id, type, display_label, bank_name, daily_limit, status)`
- `transactions(id, payment_id, session_id, merchant_id, user_id, order_id, amount, currency, instrument_id, status, failure_reason, idempotency_key, created_at)`

All card data stays with the UI-backend (encrypted) — the payment service only ever sees
masked labels, so PCI scope stays minimal.
