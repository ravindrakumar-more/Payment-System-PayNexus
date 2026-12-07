---
paths:
  - "docs/api/**"
  - "paynexus-api/src/main/java/**/internal/*Controller.java"
  - "paynexus_ui/lib/**"
---

# API contract rules

- `docs/api/UI_BACKEND_API.md` and `docs/api/PAYMENT_GATEWAY_API.md` are the contract. Update them in the same
  change as the code; the docs, `lib/types.ts` and the Java records must agree field-for-field.
- Backwards compatibility for `/gateway/v1`: merchants integrate against it — never rename/remove fields or
  change meanings; add optional fields only. Breaking changes need `/gateway/v2`.
- Error bodies always `ApiError {status, error, code, message, timestamp, fieldErrors?}`; document new `code`s.
- Money is a JSON number in rupees with ≤ 2 decimals; timestamps ISO-8601 UTC; ids are prefixed strings.
- POSTs that create money-moving objects accept `Idempotency-Key`.
