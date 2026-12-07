#!/usr/bin/env bash
# Fails if secret material is about to be committed (or exists in tracked files with --all).
#
#   ./scripts/check-secrets.sh            # scan staged changes (used by .githooks/pre-commit + Claude hook)
#   ./scripts/check-secrets.sh --all      # scan every tracked file
#
# Enable the git hook once per clone:   git config core.hooksPath .githooks
set -uo pipefail

MODE="${1:---staged}"
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT" || exit 1

if [[ "$MODE" == "--all" ]]; then
  FILES=$(git ls-files)
else
  FILES=$(git diff --cached --name-only --diff-filter=ACMR)
fi
[[ -z "$FILES" ]] && exit 0

fail=0

# 1) Files that must never be committed.
while IFS= read -r f; do
  case "$f" in
    *.env.example) ;;
    .env|*/.env|.env.*|*/.env.*|*.pem|*.key|*.p12|*.jks|*id_rsa*)
      echo "✗ forbidden file staged: $f"; fail=1 ;;
  esac
done <<< "$FILES"

# 2) Secret-looking values (assignments with a non-empty value, private keys, live keys).
PATTERNS=(
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  '(PAYNEXUS_JWT_SECRET|PAYNEXUS_ENCRYPTION_KEY|DB_PASSWORD|PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD|PAYNEXUS_SEED_SHOPKART_API_SECRET|PAYNEXUS_SEED_SHOPKART_WEBHOOK_SECRET|MAIL_PASSWORD)=[^[:space:]$}]+'
  'jwt-secret:[[:space:]]*[^$[:space:]][^[:space:]]{8,}'
  'encryption-key:[[:space:]]*[^$[:space:]][^[:space:]]{8,}'
  'sk_live_[A-Za-z0-9]{8,}'
  'sk_test_[a-z0-9]{20,}'
  'whsec_[a-z0-9]{16,}'
  'AKIA[0-9A-Z]{16}'
  'ghp_[A-Za-z0-9]{30,}'
  'xox[baprs]-[A-Za-z0-9-]{10,}'
)
while IFS= read -r f; do
  [[ -f "$f" ]] || continue
  case "$f" in
    *.png|*.jpg|*.ico|*.woff*|package-lock.json|scripts/check-secrets.sh|scripts/generate-env.sh) continue ;;
  esac
  for p in "${PATTERNS[@]}"; do
    if [[ "$MODE" == "--all" ]]; then
      hits=$(grep -nE -- "$p" "$f" 2>/dev/null)
    else
      hits=$(git show ":$f" 2>/dev/null | grep -nE -- "$p")
    fi
    if [[ -n "$hits" ]]; then
      echo "✗ possible secret in $f:"
      echo "$hits" | sed 's/^/    /' | cut -c1-160
      fail=1
    fi
  done
done <<< "$FILES"

if [[ $fail -ne 0 ]]; then
  echo
  echo "Secrets belong in the git-ignored .env (see .env.example / scripts/generate-env.sh), never in git."
  exit 1
fi
echo "✓ no secrets found"
