#!/usr/bin/env bash
# Creates a git-ignored .env with freshly generated secrets for local development.
#
#   ./scripts/generate-env.sh            # demo accounts use the password "demo@12345"
#   ./scripts/generate-env.sh --random   # demo/admin passwords are random too (printed once)
#   ./scripts/generate-env.sh --force    # overwrite an existing .env
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env"
RANDOM_PASSWORDS=false
FORCE=false
for arg in "$@"; do
  case "$arg" in
    --random) RANDOM_PASSWORDS=true ;;
    --force) FORCE=true ;;
    *) echo "unknown option: $arg" >&2; exit 1 ;;
  esac
done

if [[ -f "$ENV_FILE" && "$FORCE" != true ]]; then
  echo ".env already exists (use --force to overwrite)." >&2
  exit 1
fi
command -v openssl >/dev/null || { echo "openssl is required" >&2; exit 1; }

rand() { openssl rand -hex "$1"; }
if [[ "$RANDOM_PASSWORDS" == true ]]; then
  DEMO_PASSWORD="Demo$(rand 6)1"
  ADMIN_PASSWORD="Admin$(rand 6)1"
else
  DEMO_PASSWORD="demo@12345"   # local-only convenience login, as requested for testing
  ADMIN_PASSWORD="demo@12345"
fi

sed \
  -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$(rand 16)|" \
  -e "s|^PAYNEXUS_JWT_SECRET=.*|PAYNEXUS_JWT_SECRET=$(rand 48)|" \
  -e "s|^PAYNEXUS_ENCRYPTION_KEY=.*|PAYNEXUS_ENCRYPTION_KEY=$(openssl rand -base64 32)|" \
  -e "s|^PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD=.*|PAYNEXUS_BOOTSTRAP_ADMIN_PASSWORD=$ADMIN_PASSWORD|" \
  -e "s|^PAYNEXUS_SEED_DEMO_PASSWORD=.*|PAYNEXUS_SEED_DEMO_PASSWORD=$DEMO_PASSWORD|" \
  -e "s|^PAYNEXUS_SEED_SHOPKART_API_KEY=.*|PAYNEXUS_SEED_SHOPKART_API_KEY=pk_test_shopkart|" \
  -e "s|^PAYNEXUS_SEED_SHOPKART_API_SECRET=.*|PAYNEXUS_SEED_SHOPKART_API_SECRET=sk_test_$(rand 20)|" \
  -e "s|^PAYNEXUS_SEED_SHOPKART_WEBHOOK_SECRET=.*|PAYNEXUS_SEED_SHOPKART_WEBHOOK_SECRET=whsec_$(rand 16)|" \
  -e "s|^UI_DEMO_PASSWORD=.*|UI_DEMO_PASSWORD=$DEMO_PASSWORD|" \
  "$ROOT/.env.example" > "$ENV_FILE"
chmod 600 "$ENV_FILE"

echo "Wrote $ENV_FILE (mode 600, git-ignored)."
echo "  admin: admin@paynexus.com / $ADMIN_PASSWORD"
echo "  user : demo@paynexus.com  / $DEMO_PASSWORD"
echo "  ShopKart test keys: see PAYNEXUS_SEED_SHOPKART_* in .env"
