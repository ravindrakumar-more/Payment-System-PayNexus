# Security rules (always on)

- Read `.claude/policies/secrets.md` before touching config, seeds, tests, Docker or docs.
- Never read, print, or edit `.env` / `.env.local` (denied in `.claude/settings.json`); use `.env.example`.
- Never log secrets, tokens, full card numbers, CVVs or passwords. Masked card = brand + last 4 only.
- Passwords: `PasswordEncoder` (delegating/bcrypt). One-time tokens (email verification, invites): store only
  the SHA-256, email the raw token, expire them, make them single-use.
- API secrets: store SHA-256 only; show once at creation/rotation. Webhook secrets: AES-GCM encrypted
  (`FieldEncryptor`) because they are needed to sign.
- Signatures: HMAC-SHA256, compare with `Hashing.constantTimeEquals`.
- Callback URLs: http(s) only; per-session overrides must share the registered host (no open redirect).
- Authorization: admin routes by path + role; user data always scoped by JWT subject; merchant data by
  authenticated merchant id; return 404 (not 403) for other tenants' objects.
- Run `./scripts/check-secrets.sh` before committing (also enforced by the Claude hook and `.githooks/pre-commit`).
