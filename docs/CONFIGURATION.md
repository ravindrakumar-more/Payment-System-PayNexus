# Configuration reference

The API reads `paynexus-api/src/main/resources/application.yml`. Any key can be overridden by an environment
variable (Spring relaxed binding, e.g. `paynexus.wallet.initial-credit` → `PAYNEXUS_WALLET_INITIAL_CREDIT`).
For local runs, the API imports git-ignored `.env` and `db.properties` files from the module folder or
the repo root. Set your PostgreSQL connection values in `db.properties`; if it does not exist, create it
from `db.properties.example`. The actual `db.properties` is git-ignored.
`./scripts/generate-env.sh` creates the `.env` for application secrets and Compose.

## Secrets (required, no defaults)

| Env var | Purpose |
|---|---|
| `DB_PASSWORD` | PostgreSQL password |
| `PAYNEXUS_JWT_SECRET` | HS256 key for access tokens (≥ 32 bytes) |
| `PAYNEXUS_ENCRYPTION_KEY` | base64 of 32 bytes: AES-256-GCM for card numbers and webhook secrets. **Keep it stable**, because data encrypted with an old key can't be read with a new one |
| `PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD` | Password of the default admin (only used when no admin exists yet) |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | SMTP credentials (empty for Mailpit) |

## Platform

| Key / env | Default | Meaning |
|---|---|---|
| `DB_URL` | built from `DB_HOST`, `DB_PORT`, and `DB_NAME` | Optional full JDBC URL override |
| `DB_HOST` | `localhost` | PostgreSQL server host; use Render's internal database host when deployed there |
| `DB_PORT` | `5432` | PostgreSQL server port |
| `DB_NAME` | `paynexus` | PostgreSQL database name |
| `DB_USERNAME` | `paynexus` | DB user |
| `db.properties` | — | Optional local properties file; copy from root `db.properties.example`. Do not commit the populated file |
| `PAYNEXUS_UI_BASE_URL` | `http://localhost:3000` | Used to build email links and `checkoutUrl`; use `http://localhost:8080` for the integrated Compose app and the public site URL in production |
| `PAYNEXUS_CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated browser origins |
| `paynexus.security.jwt-ttl` | `12h` | Access token lifetime |
| `PAYNEXUS_BOOTSTRAP_ADMIN_EMAIL` | `admin@paynexus.com` | Default admin email |
| `PAYNEXUS_MAIL_ENABLED` | `true` | `false` only logs emails |
| `MAIL_HOST` / `MAIL_PORT` | `localhost` / `1025` | SMTP server (Mailpit locally) |
| `SPRING_PROFILES_ACTIVE=prod` | — | No demo data, Swagger off, secrets mandatory |

## Demo data (dev only)

| Env | Default | Meaning |
|---|---|---|
| `PAYNEXUS_SEED_DEMO_DATA` | `false` | Seeds `demo@paynexus.com` (approved Visa + UPI, ₹50k), `priya@paynexus.com` (pending debit card) and the ShopKart merchant |
| `PAYNEXUS_SEED_DEMO_PASSWORD` | — | Password of the seeded users. When empty, the users aren't seeded |
| `PAYNEXUS_SEED_SHOPKART_ENABLED` | `false` | Seeds only the ShopKart merchant when demo data is disabled; useful for production VM deployments using the built-in ShopKart checkout |
| `PAYNEXUS_SEED_SHOPKART_API_KEY` / `_API_SECRET` / `_WEBHOOK_SECRET` | random | ShopKart test credentials |

## Business rules

| Key | Default | Meaning |
|---|---|---|
| `paynexus.identity.verification-ttl` | `24h` | Email verification link lifetime |
| `paynexus.adminmgmt.invite-ttl` | `72h` | Admin invite lifetime |
| `paynexus.onboarding.auto-approve-enabled` | `false` | Auto-approve card/UPI requests no admin decided in time |
| `paynexus.onboarding.auto-approve-after` | `1h` | Delay before that auto-approval |
| `paynexus.wallet.initial-credit` | `50000` | Credited once, on the first approved payment method |
| `paynexus.wallet.fund-request.min-amount` / `max-amount` | `100` / `100000` | Fund request bounds |
| `paynexus.wallet.fund-request.auto-approve-enabled` | `true` | Auto-approve pending fund requests |
| `paynexus.wallet.fund-request.auto-approve-after` | `1h` | How long admins have before auto-approval |
| `paynexus.wallet.fund-request.check-interval` | `60s` | Auto-approval job period |
| `paynexus.gateway.session-ttl` | `30m` | Checkout session lifetime |
| `paynexus.gateway.decline-amount-suffix` | `01` | Simulated issuer decline (`""` disables it) |
| `paynexus.gateway.daily-limit-zone` | `Asia/Kolkata` | Defines "today" for instrument daily limits |
| `paynexus.gateway.webhooks.max-attempts` / `timeout` / `initial-backoff` / `poll-interval` | `6` / `5s` / `1m` / `15s` | Webhook delivery |
| `paynexus.demo-store.merchant-id` | `mrc_shopkart` | Merchant used by the built-in demo store |

## UI (`paynexus_ui/.env.local`, inlined at build time)

| Env | Default | Meaning |
|---|---|---|
| `NEXT_PUBLIC_DUMMY_DATA` | `true` | `true` = in-browser simulated data, `false` = live API |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8080/api/v1` | Platform API |
| `NEXT_PUBLIC_PAYMENT_API_BASE_URL` | `http://localhost:8080/gateway/v1` | Gateway (hosted endpoints) |
| `NEXT_PUBLIC_DEMO_PASSWORD` | empty | Demo account password (dummy seeds + "Fill demo" buttons). It's public, so use it only for local demos |

In docker-compose the UI image is built with `UI_DUMMY_DATA` and `UI_DEMO_PASSWORD` from `.env`.
