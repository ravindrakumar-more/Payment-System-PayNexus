# Policy: secrets & configuration

**Rule: no secret value is ever committed** — not in Java defaults, `application*.yml`, tests, Dockerfiles,
compose files, docs, examples or UI code. This includes "dev-only" placeholders.

## What counts as a secret
DB passwords, `PAYNEXUS_JWT_SECRET`, `PAYNEXUS_ENCRYPTION_KEY`, admin/demo passwords, merchant API secrets
(`sk_*`), webhook secrets (`whsec_*`), SMTP credentials, cloud/API tokens, private keys/keystores.

## Where secrets live
| Context | Source |
|---|---|
| Local dev | `.env` at repo root (git-ignored, mode 600) created by `./scripts/generate-env.sh` |
| docker compose | same `.env` via `env_file` |
| Tests | generated per run (`@DynamicPropertySource`) |
| Shared/prod | the platform's secret store injected as env vars; `SPRING_PROFILES_ACTIVE=prod` |

## How code must consume them
- YAML: `${ENV_NAME:}` with an **empty** default; Java validates and fails fast with a message naming the
  variable and pointing to `.env.example`.
- `.env.example` documents every variable with an empty value.
- `NEXT_PUBLIC_*` values are public (shipped to the browser) — never secrets.

## Enforcement
- `./scripts/check-secrets.sh` (staged or `--all`), wired into `.githooks/pre-commit`
  (`git config core.hooksPath .githooks`) and the Antigravity `PreToolUse` hook in `.agents/hooks.json`.
- `.gitignore` excludes `.env`, `.env.*` (except `.env.example`), keys and keystores.

## If a secret was committed
Rotate it first (assume it is compromised), then remove it from history before pushing
(`git commit --amend` / interactive rebase for unpushed commits; history rewrite + force push only with
the repo owner's approval for pushed ones).
