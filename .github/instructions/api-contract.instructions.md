---
applyTo: "docs/api/**,paynexus-api/src/main/java/**/internal/*Controller.java,paynexus_ui/lib/**"
---

# API contract rules

- `docs/api/UI_BACKEND_API.md` and `docs/api/PAYMENT_GATEWAY_API.md` are the source of truth. Update the
  relevant contract in the same change as backend/UI code. Keep the docs, `lib/types.ts`, and Java records
  aligned field-for-field.
- Treat `/gateway/v1` as a merchant integration contract: preserve existing field names and meanings;
  add optional fields only. Use `/gateway/v2` for breaking changes.
- Keep error bodies in the `ApiError {status, error, code, message, timestamp, fieldErrors?}` shape and
  document new error codes.
- Money is a JSON number in rupees with at most two decimals; timestamps are ISO-8601 UTC; IDs are prefixed
  strings.
- POST requests that create money-moving objects must accept `Idempotency-Key`.
