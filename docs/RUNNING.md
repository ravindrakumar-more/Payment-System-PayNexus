# Running & testing PayNexus

## Prerequisites
- Docker (Desktop) running
- For running from source: JDK 25 and Node 20+ (the Maven wrapper is included)

## 1. Secrets
```bash
./scripts/generate-env.sh            # demo/admin password "demo@12345"; add --random for random passwords
git config core.hooksPath .githooks  # pre-commit secret scan
```
`.env` is git-ignored (mode 600). Never commit it. Regenerating with `--force` rotates every secret,
including `PAYNEXUS_ENCRYPTION_KEY`, so reset the DB afterwards (`docker compose down -v`).

## 2. Everything in Docker
```bash
docker compose up --build -d
docker compose ps
docker compose logs -f api
```
UI http://localhost:3000 · Swagger http://localhost:8080/swagger-ui.html · Mailpit http://localhost:8025

Both images are **multistage**:
- `paynexus-api/Dockerfile`: JDK 25 + Maven wrapper build → Spring Boot layered extraction → JRE 25 runtime,
  non-root, healthcheck on `/actuator/health/readiness`.
- `paynexus_ui/Dockerfile`: `npm ci` → `next build` (standalone output) → minimal Node 20 runtime, non-root.

To run the UI image on dummy data, set `UI_DUMMY_DATA=true` in `.env` and run `docker compose build ui`.

## 3. From source
```bash
docker compose up -d postgres mailpit
(cd paynexus-api && ./mvnw spring-boot:run)                 # imports ../.env
(cd paynexus_ui && cp .env.example .env.local && npm install && npm run dev:live)   # or dev:dummy
```

## 4. Switching the UI between dummy and live data

| Mode | How | Backend needed |
|---|---|---|
| Dummy | `NEXT_PUBLIC_DUMMY_DATA=true` (`npm run dev:dummy`) | no. Data is in localStorage; "Reset demo data" in the user menu |
| Live | `NEXT_PUBLIC_DUMMY_DATA=false` (`npm run dev:live`) | yes, `paynexus-api` on :8080 |

The header shows **DUMMY DATA MODE** or **LIVE API**.

## 5. Tests
```bash
cd paynexus-api && ./mvnw test        # Docker required (Testcontainers PostgreSQL)
cd paynexus_ui && npx tsc --noEmit && npx next build
./scripts/check-secrets.sh --all
```
- `ModularityTests` checks module boundaries and generates module diagrams.
- `PlatformFlowIntegrationTest` runs over real HTTP against PostgreSQL and covers:
  - security rules
  - registration and email verification (with single-use tokens)
  - Luhn validation and card masking
  - admin approval → ₹50k wallet credit
  - fund-request auto-approval
  - the full gateway flow: idempotency, duplicate orders, callback-host check, payment, double-pay guard,
    signed callback, tamper detection, partial and over-refund, issuer decline, failure return
  - admin invite onboarding and the deactivation guards
  - merchant onboarding, key generation and key rotation

## 6. Manual end-to-end walkthrough (live)
1. Register a new user → open Mailpit → click the verification link.
2. Dashboard → **Request payment method** (UPI works unverified; cards need a verified email).
3. Sign in as admin → approve the request → the user's wallet shows ₹50,000 and Mailpit has the emails.
4. As the user → **Checkout** (ShopKart) → buy → hosted `/pay` page → pay → you're redirected to
   `/checkout/result` with **signature verified**.
5. Buy the ₹1,001 product → declined → *Try another method* or *Return to merchant*.
6. Wallet → **Request funds** → don't decide it as admin → it's auto-approved after the configured delay.
7. Dashboard → **Developer / API** → apply (with a callback URL) → admin approves → **Generate keys** →
   call `POST /gateway/v1/checkout/sessions` with them (see `docs/api/PAYMENT_GATEWAY_API.md`).
8. Admin → **Admins** → invite an email → open the link from Mailpit → set a password → new admin.
