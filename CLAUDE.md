# PayNexus — guide for Claude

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

1. **No secrets in git** — not in code defaults, YAML, tests, docs or examples. See `.claude/policies/secrets.md`.
2. **Contract first** — change `docs/api/*.md`, then backend, then BOTH `paynexus_ui/lib/realApi.ts` and
   `lib/dummyApi.ts`. See skill `add-api-endpoint`.
3. **Module boundaries** — modules talk only through their top-level package (API types, events).
   `internal` packages are private. `ModularityTests` must stay green.
4. **Money** — `BigDecimal` (scale 2) in Java, never `double`; wallet moves only through `WalletOperations`.
5. **Card data** — PAN AES-GCM encrypted, CVV never stored, never returned. See `.claude/policies/data-handling.md`.

Detailed rules live in `.claude/rules/` (auto-scoped by path) and how-tos in `.claude/skills/`.
