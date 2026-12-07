#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

local_setting() {
  local name="$1"
  local fallback="$2"
  local value

  case "$name" in
    DB_HOST) value="${DB_HOST:-}" ;;
    DB_PORT) value="${DB_PORT:-}" ;;
    DB_NAME) value="${DB_NAME:-}" ;;
    DB_USERNAME) value="${DB_USERNAME:-}" ;;
    *) echo "Unsupported local setting: $name" >&2; return 1 ;;
  esac

  if [[ -z "$value" && -f "$ROOT/.env" ]]; then
    value="$(awk -F= -v key="$name" '$1 == key { sub(/^[^=]*=/, ""); print; exit }' "$ROOT/.env")"
  fi

  if [[ -z "$value" && -f "$ROOT/db.properties" ]]; then
    value="$(awk -F= -v key="$name" '$1 == key { sub(/^[^=]*=/, ""); print; exit }' "$ROOT/db.properties")"
  fi

  printf '%s' "${value:-$fallback}"
}

DB_HOST_VALUE="$(local_setting DB_HOST localhost)"
DB_PORT_VALUE="$(local_setting DB_PORT 5432)"
DB_NAME_VALUE="$(local_setting DB_NAME paynexus)"
DB_USERNAME_VALUE="$(local_setting DB_USERNAME paynexus)"

if command -v pg_isready >/dev/null 2>&1; then
  postgres_ready=false
  pg_isready -q -h "$DB_HOST_VALUE" -p "$DB_PORT_VALUE" -d "$DB_NAME_VALUE" -U "$DB_USERNAME_VALUE" && postgres_ready=true
else
  postgres_ready=false
  (exec 3<>"/dev/tcp/$DB_HOST_VALUE/$DB_PORT_VALUE") 2>/dev/null && postgres_ready=true
fi

if [[ "$postgres_ready" != true ]]; then
  echo "PostgreSQL is not accepting connections at $DB_HOST_VALUE:$DB_PORT_VALUE." >&2
  echo "Start your local PostgreSQL service, or use 'docker compose up -d --wait postgres'." >&2
  exit 1
fi

cd "$ROOT/paynexus-api"
exec ./mvnw spring-boot:run
