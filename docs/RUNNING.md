# Running & testing PayNexus

## Prerequisites
- Docker (Desktop) running
- For running from source: JDK 25 and Node 20+ (the Maven wrapper is included)

## 1. Secrets
```bash
./scripts/generate-env.sh            # demo/admin password "demo@12345"; add --random for random passwords
cp -n db.properties.example db.properties
git config core.hooksPath .githooks  # pre-commit secret scan
```
`.env` is git-ignored (mode 600). Never commit it. Regenerating with `--force` rotates every secret,
including `PAYNEXUS_ENCRYPTION_KEY`, so reset the DB afterwards (`docker compose down -v`).
For source runs, fill in `db.properties` with your local PostgreSQL host, port, database name, username,
and password. It is also git-ignored; the example values assume `localhost:5432`.

## 2. Everything in Docker
```bash
docker compose up --build -d
docker compose ps
docker compose logs -f api
```
UI http://localhost:8080 · Swagger http://localhost:8080/swagger-ui.html · Mailpit http://localhost:8025

The repository-root `Dockerfile` builds the Next.js UI as static files, copies them into the Spring Boot
static resources, then packages both into one non-root JRE runtime image. The API and UI are served from
the same origin on port 8080. To also run the separate Next.js server on port 3000, opt in with
`docker compose --profile separate-ui up --build -d`; its image uses `paynexus_ui/Dockerfile`.

For the integrated image, the UI is built in live mode and calls same-origin `/api/v1` and `/gateway/v1`.
To run the optional separate UI image on dummy data, set `UI_DUMMY_DATA=true` in `.env`.

## 3. From source
```bash
[ -f .env ] || ./scripts/generate-env.sh --random
./scripts/run-api.sh                                      # checks PostgreSQL, then runs the API
(cd paynexus_ui && cp .env.example .env.local && npm install && npm run dev:live)   # or dev:dummy
```
The local PostgreSQL server must already be running, with the `paynexus` database and configured user
available. Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, and `DB_PASSWORD` in the ignored root
`.env` to match your local server. If `generate-env.sh` created a random `DB_PASSWORD`, replace it with
the password for your existing local database user. If you prefer a disposable local database, Compose
can start PostgreSQL instead: `docker compose up -d --wait postgres`.

## 4. Render deployment
Create a Render PostgreSQL instance and a Docker Web Service for PayNexus. Use the repository root as the
build context and the repository-root `Dockerfile`; it builds and serves both the static UI and API.
Set the health check path to `/actuator/health/readiness` and `SPRING_PROFILES_ACTIVE=prod`.

Configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, and `DB_PASSWORD` from the PostgreSQL
instance's **internal** connection details; the API builds its JDBC URL from these values. Do not use
`localhost` for a Render database. Add the required application secrets from `.env.example` as Render
environment variables, along with `PAYNEXUS_UI_BASE_URL` set to the public site URL and any SMTP settings
you need; do not upload or commit a local `.env` file. No Docker Compose services are needed on Render.

### Small VM without Docker (e.g. OCI Always Free, 1 GB)
Build one jar (static UI included) on your laptop and run it on the VM with plain Java + PostgreSQL:
`./oci-deploy/build-jar.sh` then `./oci-deploy/deploy.sh ubuntu@<VM_IP> --setup`. See
[`oci-deploy/README.md`](../oci-deploy/README.md) for the OCI console steps and server settings.

## 5. Switching the UI between dummy and live data

| Mode | How | Backend needed |
|---|---|---|
| Dummy | `NEXT_PUBLIC_DUMMY_DATA=true` (`npm run dev:dummy`) | no. Data is in localStorage; "Reset demo data" in the user menu |
| Live | `NEXT_PUBLIC_DUMMY_DATA=false` (`npm run dev:live`) | yes, `paynexus-api` on :8080 |

The header shows **DUMMY DATA MODE** or **LIVE API**.

## 6. Tests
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

## 7. Manual end-to-end walkthrough (live)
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
