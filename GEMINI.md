# PayNexus — guide for Antigravity

A demo **Razorpay/Stripe-style payment platform**. Users get a credit card, debit card or UPI handle approved
by an admin, receive a wallet credit, and pay at any merchant that has integrated the **Payment Gateway API**.

| Part | Path | Stack |
|---|---|---|
| Backend (one Spring Modulith app) | `paynexus-api/` | Java 25, Spring Boot 4.2, Spring Modulith 2.2, JPA + Flyway, PostgreSQL |
| UI | `paynexus_ui/` | Next.js 13 (app router), Tailwind, shadcn/ui; **dummy mode** or **live API** |
| Contracts (source of truth) | `docs/api/` | `UI_BACKEND_API.md` (`/api/v1`), `PAYMENT_GATEWAY_API.md` (`/gateway/v1`) |
| Architecture / ops docs | `docs/` | `ARCHITECTURE.md`, `CONFIGURATION.md`, `RUNNING.md` |

## Commands

```bash
./scripts/generate-env.sh                 # once: git-ignored .env with random secrets
docker compose up --build -d              # full stack (UI :3000, API :8080, Mailpit :8025)
cd paynexus-api && ./mvnw test            # needs Docker (Testcontainers) — includes Modulith boundary test
cd paynexus_ui && npx tsc --noEmit && npx next build
./scripts/check-secrets.sh --all          # secret scan
```

## Non-negotiables

1. **No secrets in git** — not in code defaults, YAML, tests, docs or examples. See `.agents/policies/secrets.md`.
2. **Contract first** — change `docs/api/*.md`, then backend, then BOTH `paynexus_ui/lib/realApi.ts` and
   `lib/dummyApi.ts`. See skill `add-api-endpoint`.
3. **Module boundaries** — modules talk only through their top-level package (API types, events).
   `internal` packages are private. `ModularityTests` must stay green.
4. **Money** — `BigDecimal` (scale 2) in Java, never `double`; wallet moves only through `WalletOperations`.
5. **Card data** — PAN AES-GCM encrypted, CVV never stored, never returned. See `.agents/policies/data-handling.md`.

## Security rules (always on)

- Read `.agents/policies/secrets.md` before touching config, seeds, tests, Docker or docs.
- Never read, print, or edit `.env` / `.env.local` (guarded by `.agents/hooks.json`); use `.env.example`.
- Never log secrets, tokens, full card numbers, CVVs or passwords. Masked card = brand + last 4 only.
- Passwords: `PasswordEncoder` (delegating/bcrypt). One-time tokens (email verification, invites): store only
  the SHA-256, email the raw token, expire them, make them single-use.
- API secrets: store SHA-256 only; show once at creation/rotation. Webhook secrets: AES-GCM encrypted
  (`FieldEncryptor`) because they are needed to sign.
- Signatures: HMAC-SHA256, compare with `Hashing.constantTimeEquals`.
- Callback URLs: http(s) only; per-session overrides must share the registered host (no open redirect).
- Authorization: admin routes by path + role; user data always scoped by JWT subject; merchant data by
  authenticated merchant id; return 404 (not 403) for other tenants' objects.
- Run `./scripts/check-secrets.sh` before committing (also enforced by `.agents/hooks.json` and `.githooks/pre-commit`).

## API contract rules (when touching `docs/api/**`, controllers, or `paynexus_ui/lib/**`)

- `docs/api/UI_BACKEND_API.md` and `docs/api/PAYMENT_GATEWAY_API.md` are the contract. Update them in the same
  change as the code; the docs, `lib/types.ts` and the Java records must agree field-for-field.
- Backwards compatibility for `/gateway/v1`: merchants integrate against it — never rename/remove fields or
  change meanings; add optional fields only. Breaking changes need `/gateway/v2`.
- Error bodies always `ApiError {status, error, code, message, timestamp, fieldErrors?}`; document new `code`s.
- Money is a JSON number in rupees with <= 2 decimals; timestamps ISO-8601 UTC; ids are prefixed strings.
- POSTs that create money-moving objects accept `Idempotency-Key`.

Directory-scoped rules live in `paynexus-api/GEMINI.md`, `paynexus_ui/GEMINI.md`, and `docs/api/GEMINI.md`.
Policies live in `.agents/policies/` and reusable workflows in `.agents/skills/`.
