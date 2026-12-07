# PayNexus — Payment Gateway API (merchant-facing)

Any e-commerce backend integrates PayNexus the same way it would integrate Razorpay or Stripe:
**create a checkout session on your server → send the customer to the hosted checkout page →
the customer comes back to your `callbackUrl` with a signed result → (optionally) receive a webhook.**

- Base URL (local): `http://localhost:8080/gateway/v1`
- Hosted checkout page (UI): `http://localhost:3000/pay?session=cks_...`
- Swagger UI: `http://localhost:8080/swagger-ui.html` (group **gateway**)

## 0. Getting API access

1. Register on PayNexus and verify your email.
2. Go to **Dashboard → Developer / API** and apply with your business name, website, **callback URL**
   (where customers are redirected after paying) and an optional **webhook URL**.
3. An admin approves the application, and you get an email.
4. Click **Generate API keys**. You get `apiKey` (`pk_test_...`), `apiSecret` (`sk_test_...`) and `webhookSecret`
   (`whsec_...`). The secrets are shown **once**. Rotating them invalidates the old ones.

Dev seed: when `PAYNEXUS_SEED_DEMO_DATA=true`, the demo merchant **ShopKart** (`mrc_shopkart`) is created with the
credentials from `PAYNEXUS_SEED_SHOPKART_API_KEY` / `_API_SECRET` / `_WEBHOOK_SECRET` in your git-ignored `.env`
(`scripts/generate-env.sh` fills them; the secret values are random per machine and are never committed).

## 1. Authentication

| Caller | Headers |
|---|---|
| Merchant server (server-to-server) | `X-API-KEY: pk_test_...` and `X-API-SECRET: sk_test_...` |
| Hosted checkout (customer's browser) | `Authorization: Bearer <PayNexus user JWT>`. The customer signs in to PayNexus |

Never put `X-API-SECRET` in a browser.

**Idempotency:** send `Idempotency-Key: <uuid>` on `POST /checkout/sessions` and on refunds. A replay
with the same key returns the original object instead of creating a new one.

**Errors:**

```json
{ "status": 422, "error": "Unprocessable Entity", "code": "insufficient_funds",
  "message": "Insufficient wallet balance", "timestamp": "2026-12-07T10:15:00Z" }
```

Codes: `invalid_request`, `unauthorized`, `session_not_found`, `session_expired`, `session_completed`,
`session_closed`, `merchant_inactive`, `instrument_not_found`, `instrument_inactive`, `duplicate_order`,
`invalid_callback_url`, `refund_exceeds_amount`, `payment_not_found`.

---

## 2. Checkout sessions (merchant server)

### POST /checkout/sessions

```json
{
  "amount": 2499.00,
  "currency": "INR",
  "orderId": "ORD-88121",
  "description": "Order ORD-88121 — Electronics",
  "customerEmail": "aarav@example.com",
  "callbackUrl": "https://shop.example.com/payments/paynexus/callback",
  "metadata": { "cartId": "c_77" }
}
```

- `amount` must be between 1 and 1,000,000, with at most 2 decimals.
- `orderId` must be unique per merchant (`409 duplicate_order`).
- `callbackUrl` is optional. If you leave it out, the merchant's registered callback URL is used. If you send it, it
  must be on the **same host** as the registered one (`422 invalid_callback_url`), which prevents open redirects.
- The session expires after 30 minutes (`paynexus.gateway.session-ttl`).

Response `201`:

```json
{
  "id": "cks_k3j2h1g0f9e8d7",
  "checkoutUrl": "http://localhost:3000/pay?session=cks_k3j2h1g0f9e8d7",
  "status": "CREATED",
  "amount": 2499.00, "currency": "INR",
  "orderId": "ORD-88121", "description": "Order ORD-88121 — Electronics",
  "callbackUrl": "https://shop.example.com/payments/paynexus/callback",
  "paymentId": null,
  "metadata": { "cartId": "c_77" },
  "expiresAt": "2026-12-07T10:45:00Z", "createdAt": "2026-12-07T10:15:00Z"
}
```

**Redirect your customer to `checkoutUrl`.**

### GET /checkout/sessions/{id}

Returns the same object. `status` is one of `CREATED` · `COMPLETED` · `CANCELLED` · `EXPIRED`.

## 3. The customer flow (hosted checkout)

1. The customer opens `checkoutUrl`. If they aren't signed in, PayNexus asks them to sign in and then returns to the page.
2. They pick one of their **approved** instruments (credit card, debit card or UPI) and pay.
3. PayNexus processes the payment:
   1. Checks that the session is `CREATED` and not expired.
   2. Checks that the instrument belongs to the customer and is `ACTIVE`.
   3. Simulates the issuer: amounts whose rupee part ends in **01** (e.g. ₹1001, ₹2501) are declined. You can change this with
      `paynexus.gateway.decline-amount-suffix`.
   4. Checks the instrument's daily limit (net successful payments today plus this amount).
   5. Debits the customer's wallet.
   6. Stores the payment and queues the webhook.

   A decline in steps 3–5 doesn't produce an HTTP error. It is stored as a **FAILED** payment with a
   `failureReason` (`Payment declined by issuing bank`, `Daily limit exceeded for this payment method` or
   `Insufficient wallet balance`), and a `payment.failed` webhook is sent.
4. **Success:** the customer is redirected to your `callbackUrl`.
   **Failure:** the customer can retry with another method, or go back to your site with a `FAILED` status.
   **Cancel:** they go back with a `CANCELLED` status.

### Callback redirect

```
GET {callbackUrl}?paynexus_session_id=cks_...&paynexus_payment_id=pay_...&paynexus_order_id=ORD-88121
                 &status=SUCCESS&paynexus_signature=5f2c...e1
```

`paynexus_payment_id` is empty when the status is `CANCELLED`.

**Always verify the signature on your server before you fulfil the order:**

```
signature = hex( HMAC_SHA256( key = webhookSecret,
                              message = session_id + "|" + payment_id + "|" + order_id + "|" + status ) )
```

Java:

```java
Mac mac = Mac.getInstance("HmacSHA256");
mac.init(new SecretKeySpec(webhookSecret.getBytes(UTF_8), "HmacSHA256"));
String expected = HexFormat.of().formatHex(mac.doFinal(
    (sessionId + "|" + paymentId + "|" + orderId + "|" + status).getBytes(UTF_8)));
boolean valid = MessageDigest.isEqual(expected.getBytes(UTF_8), signature.getBytes(UTF_8));
```

Node:

```js
const expected = crypto.createHmac('sha256', webhookSecret)
  .update(`${sessionId}|${paymentId}|${orderId}|${status}`).digest('hex');
const valid = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
```

Then confirm the final state with `GET /payments/{paymentId}` (server-to-server) before you ship anything.

### Hosted-checkout endpoints (used by the PayNexus UI)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/hosted/sessions/{id}` | public | `{id, merchantId, merchantName, amount, currency, orderId, description, status, expiresAt}` |
| GET | `/hosted/instruments` | user JWT | `{instruments: PaymentInstrument[], walletBalance}` |
| POST | `/hosted/sessions/{id}/pay` | user JWT | `{instrumentId}` → `{payment: Transaction, redirectUrl}` (`redirectUrl` is null on failure) |
| POST | `/hosted/sessions/{id}/return` | user JWT | `{status: 'FAILED'\|'CANCELLED'}` → `{redirectUrl}`. Sends the customer back after a failure or cancel |

## 4. Payments (merchant server)

| Method | Path | Notes |
|---|---|---|
| GET | `/payments/{paymentId}` | `Payment` |
| GET | `/payments?orderId=ORD-88121` | `Payment[]` for that order (failed attempts plus the successful one) |
| POST | `/payments/{paymentId}/refunds` | `{amount?, reason}`. Leave `amount` out to refund the remainder. → `201 Refund` |
| GET | `/payments/{paymentId}/refunds` | `Refund[]` |

```json
// Payment
{ "id": "pay_...", "paymentId": "pay_...", "sessionId": "cks_...", "merchantId": "mrc_...", "merchantName": "ShopKart",
  "orderId": "ORD-88121", "description": "...", "amount": 2499.00, "refundedAmount": 0, "currency": "INR",
  "instrumentId": "ins_...", "instrumentLabel": "Visa •• 4242", "type": "CREDIT_CARD", "userId": "usr_...",
  "status": "SUCCESS", "failureReason": null, "createdAt": "..." }

// Refund
{ "id": "rfd_...", "paymentId": "pay_...", "amount": 500.00, "reason": "Item returned", "status": "PROCESSED", "createdAt": "..." }
```

Refunds credit the customer's wallet. The payment becomes `PARTIALLY_REFUNDED`, or `REFUNDED` once the full
amount is refunded. Refunding more than what's left fails with `422 refund_exceeds_amount`.

## 5. Webhooks

Events: `payment.success`, `payment.failed`, `refund.processed`. PayNexus POSTs them to your `webhookUrl` with:

```
Content-Type: application/json
X-PayNexus-Event: payment.success
X-PayNexus-Signature: t=1765102500,v1=<hex(HMAC_SHA256(webhookSecret, t + "." + rawBody))>
```

```json
{ "id": "evt_...", "event": "payment.success", "createdAt": "2026-12-07T10:15:00Z",
  "data": { "paymentId": "pay_...", "sessionId": "cks_...", "orderId": "ORD-88121",
            "amount": 2499.00, "currency": "INR", "status": "SUCCESS", "failureReason": null } }
```

- Verify the HMAC over the **raw body** and reject timestamps more than 5 minutes off.
- Reply `2xx` within 5 seconds. If you don't, the delivery is retried with exponential backoff
  (1m, 2m, 4m, 8m, 16m) for up to 6 attempts, then marked `FAILED`.
- Your handler must be idempotent, because the same `id` can arrive more than once.

## 6. Quick start (curl)

```bash
# Load the ShopKart test keys from your local .env (never hard-code secrets)
set -a; source .env; set +a

# 1. Merchant server creates a session
curl -s -X POST http://localhost:8080/gateway/v1/checkout/sessions \
  -H "X-API-KEY: $PAYNEXUS_SEED_SHOPKART_API_KEY" -H "X-API-SECRET: $PAYNEXUS_SEED_SHOPKART_API_SECRET" \
  -H 'Content-Type: application/json' -H "Idempotency-Key: $(uuidgen)" \
  -d '{"amount":2499,"orderId":"ORD-1001","description":"Headphones"}'

# 2. Open checkoutUrl in a browser, sign in as demo@paynexus.com ($PAYNEXUS_SEED_DEMO_PASSWORD), pay.
# 3. You land on the callbackUrl with ?status=SUCCESS&paynexus_signature=...

# 4. Confirm server-side
curl -s http://localhost:8080/gateway/v1/payments/pay_xxx \
  -H "X-API-KEY: $PAYNEXUS_SEED_SHOPKART_API_KEY" -H "X-API-SECRET: $PAYNEXUS_SEED_SHOPKART_API_SECRET"
```
