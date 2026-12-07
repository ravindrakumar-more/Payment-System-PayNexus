# PayNexus

PayNexus is a demo Razorpay/Stripe-style payment platform. The backend is a Spring Modulith application
in `paynexus-api/`, the Next.js 13 UI is in `paynexus_ui/`, and API contracts are maintained in `docs/api/`.
See `docs/ARCHITECTURE.md`, `docs/CONFIGURATION.md`, and `docs/RUNNING.md` for architecture and operations.

## Repository-wide rules

- Read `.github/instructions/security.instructions.md` and the relevant path-specific instruction before
  changing code. The detailed original rules remain in `.claude/rules/` and `.claude/policies/`.
- Never read, print, or edit `.env` or `.env.local`; use `.env.example`. Never commit credentials, secrets,
  real card data, or default secret values. Secrets belong in git-ignored local env files or the deployment
  secret store. Keep `NEXT_PUBLIC_*` values public.
- Never log passwords, tokens, full card numbers, CVVs, or secrets. Store passwords using
  `PasswordEncoder`; store one-time token hashes only; store API secret hashes only; encrypt webhook
  secrets with `FieldEncryptor`. Sign with HMAC-SHA256 and compare using
  `Hashing.constantTimeEquals`.
- Keep card handling compliant: encrypt PAN with AES-GCM, never store or return CVV, and expose only brand
  plus last four digits for masked cards.
- Keep Modulith module boundaries: other modules may use only another module's top-level public API;
  internal packages remain private. Use `WalletOperations` for wallet movements.
- Represent money with `BigDecimal` (scale 2) in Java, never `double`.
- For API changes, follow the contract-first workflow in
  `.github/skills/add-api-endpoint/SKILL.md`. Keep the API docs, Java DTOs, UI types, live client, and dummy
  client consistent.
- Preserve existing user changes; avoid unrelated edits. Use existing conventions and tests. Run
  `./scripts/check-secrets.sh` before committing.

## Common commands

```bash
./scripts/generate-env.sh
docker compose up --build -d
./scripts/run-api.sh
cd paynexus-api && ./mvnw test
cd paynexus_ui && npx tsc --noEmit && npx next build
./scripts/check-secrets.sh --all
```

Reusable workflows are in `.github/skills/`. Path-specific coding rules are in `.github/instructions/`.
