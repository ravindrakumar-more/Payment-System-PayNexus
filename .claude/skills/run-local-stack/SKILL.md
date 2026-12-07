---
name: run-local-stack
description: Start, check and troubleshoot the PayNexus stack locally (docker compose or API/UI from source), including dummy vs live UI modes. Use when asked to run, demo or debug the app end-to-end.
---

# Run PayNexus locally

## Full stack in Docker
```bash
[ -f .env ] || ./scripts/generate-env.sh     # never print or commit .env
docker compose up --build -d
docker compose ps                             # api + ui should become healthy
```
- UI http://localhost:3000 (live API mode by default; `UI_DUMMY_DATA=true` in .env for dummy)
- Swagger http://localhost:8080/swagger-ui.html · Mailpit http://localhost:8025 (verification/invite emails)
- Logs: `docker compose logs -f api`

## From source (hot reload)
```bash
docker compose up -d postgres mailpit
cd paynexus-api && ./mvnw spring-boot:run          # reads ../.env automatically
cd paynexus_ui && cp .env.example .env.local && npm run dev:live   # or dev:dummy (no backend)
```

## Smoke test (live)
1. Sign in as `demo@paynexus.com` (password = `PAYNEXUS_SEED_DEMO_PASSWORD`) → dashboard shows ₹50,000 wallet.
2. Checkout → buy a product → hosted `/pay` page → pay → redirected to `/checkout/result` "Signature verified".
3. Product priced ₹1,001 → declined (demo issuer rule).
4. Admin (`admin@paynexus.com`) → approve Priya's pending debit card.

## Troubleshooting
- API exits with "Missing PAYNEXUS_…": `.env` incomplete → regenerate with `--force` (wipes demo creds).
- UI calls fail with CORS: `PAYNEXUS_CORS_ALLOWED_ORIGINS` must include the UI origin.
- Changed `NEXT_PUBLIC_*`: rebuild the UI image (`docker compose build ui`).
- Reset DB: `docker compose down -v` (destroys local data — confirm with the user first).
