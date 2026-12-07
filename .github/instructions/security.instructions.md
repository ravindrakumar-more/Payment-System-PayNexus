---
applyTo: "**"
---

# Security and secret-handling rules

- Never read, print, or edit `.env` or `.env.local`; use `.env.example`. Never commit secrets, including
  development-only placeholder values. Use git-ignored local env files or the hosting platform's secret
  store.
- Do not log secrets, tokens, full card numbers, CVVs, or passwords. Show masked cards as brand plus last
  four digits only.
- Hash passwords with `PasswordEncoder` (delegating/bcrypt). Store only SHA-256 hashes of one-time
  verification/invitation tokens and API secrets; expire and make one-time tokens single-use. Show raw API
  secrets only at creation/rotation. Encrypt webhook secrets using `FieldEncryptor`.
- Use HMAC-SHA256 signatures and `Hashing.constantTimeEquals` for comparisons.
- Restrict callback URLs to HTTP(S), and require per-session overrides to use the registered host.
- Authorize admin routes by path and role. Scope user data by JWT subject and merchant data by authenticated
  merchant ID. Return 404 rather than 403 for another tenant's object.
- YAML secret placeholders must have empty defaults. Document variables in `.env.example`; validate required
  values and fail fast rather than silently using weak values.
- Run `./scripts/check-secrets.sh` (or `./scripts/check-secrets.sh --all`) before committing. Do not edit
  `.gitignore` protections for environment files, keys, or keystores without a deliberate requirement.
