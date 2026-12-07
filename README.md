# PayNexus — demo payment platform (Razorpay / Stripe style)

PayNexus lets **users** register, request a **credit card, debit card or UPI handle**, get it approved by an
**admin**, receive a **wallet credit (₹50,000)**, and pay at any **merchant** that integrates the PayNexus
**Payment Gateway API** using hosted checkout, signed callback redirects, refunds and webhooks.

```
 ┌───────────────┐   /api/v1 (JWT)    ┌─────────────────────────────── paynexus-api (Spring Modulith) ─┐
 │ paynexus_ui   │ ─────────────────▶ │ identity · adminmgmt · onboarding · wallet · notification       │
 │ Next.js       │   /gateway/v1/     │ gateway (merchants, sessions, payments, refunds, webhooks)      │
 │ dummy | live  │   hosted (JWT)     │ demostore (built-in merchant "ShopKart")                        │
 └───────────────┘                    └───────┬───────────────────────────────┬──────────────────────────┘
        ▲  redirect to callbackUrl            │ PostgreSQL (Flyway)           │ SMTP (Mailpit locally)
        │  ?status=…&paynexus_signature=…     ▼                               ▼
 ┌──────┴────────┐   /gateway/v1 (X-API-KEY + X-API-SECRET)
 │ Merchant site │ ───────────────────────────▶ create checkout session → checkoutUrl
 └───────────────┘
```

## Quick start (Docker)

```bash
./scripts/generate-env.sh          # creates the git-ignored .env with random secrets
docker compose up --build -d
```

| What | URL |
|---|---|
| UI | http://localhost:3000 |
| API docs (Swagger) | http://localhost:8080/swagger-ui.html |
| Emails (Mailpit) | http://localhost:8025 |

Sign in as `admin@paynexus.com` or `demo@paynexus.com`. The password is the one `generate-env.sh` printed
(`demo@12345` by default; `--random` for random ones).

UI without any backend: `cd paynexus_ui && npm install && npm run dev:dummy` (in-browser seeded data).

## Repository layout

| Path | What |
|---|---|
| `paynexus-api/` | Spring Boot 4.2 / Java 25 / Spring Modulith backend, multistage `Dockerfile` |
| `paynexus_ui/` | Next.js UI, multistage `Dockerfile`, dummy ↔ live switch via `NEXT_PUBLIC_DUMMY_DATA` |
| `paynexus_ui/emailTemplates/` | Branded email templates (copied into the API's `templates/email`) |
| `docs/api/` | **API contracts**: platform API and merchant gateway API |
| `docs/` | Architecture, configuration reference, how to run |
| `scripts/` | `generate-env.sh`, `check-secrets.sh` |
| `.claude/`, `CLAUDE.md` | Rules, skills, policies, agents and hooks for Claude Code |
| `.githooks/` | Pre-commit secret scan (`git config core.hooksPath .githooks`) |

## Documentation

- [Architecture](docs/ARCHITECTURE.md): modules, flows, data model, security model
- [Running & testing](docs/RUNNING.md)
- [Configuration reference](docs/CONFIGURATION.md): every setting and env var
- [Platform API](docs/api/UI_BACKEND_API.md) (`/api/v1`)
- [Payment Gateway API](docs/api/PAYMENT_GATEWAY_API.md) (`/gateway/v1`): the merchant integration guide

## Secrets

No secret is stored in this repository. Everything sensitive comes from environment variables or the
git-ignored `.env`, and the API refuses to start without them. Enable the pre-commit scan once per clone:

```bash
git config core.hooksPath .githooks
```
