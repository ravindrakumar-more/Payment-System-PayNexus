#!/usr/bin/env bash
# Installs ONLY the runtime needed to run the PayNexus jar on an Ubuntu VM — nothing else:
#   1. Java 25 JRE (Temurin, runtime only — no JDK/Maven needed to run a jar)  → /opt/java/jre-25
#   2. PostgreSQL on the same machine, tuned for ~100 MB RAM, listening on localhost only
#
#   sudo ./env-setup.sh                 # Java + PostgreSQL
#   sudo ./env-setup.sh --no-postgres   # Java only (database runs elsewhere)
#
# Idempotent: safe to run again. Does not create databases, users, folders, services or secrets —
# setup-vm.sh does that (and calls this script).
set -euo pipefail

JAVA_HOME_DIR=/opt/java/jre-25
WITH_POSTGRES=true
for arg in "$@"; do
  case "$arg" in
    --no-postgres) WITH_POSTGRES=false ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 1 ;;
  esac
done
[[ $EUID -eq 0 ]] || { echo "run as root (sudo)" >&2; exit 1; }

export DEBIAN_FRONTEND=noninteractive
pkgs=(curl ca-certificates)
[[ "$WITH_POSTGRES" == true ]] && pkgs+=(postgresql)
echo "==> apt packages: ${pkgs[*]}"
apt-get update -qq
apt-get install -y -qq --no-install-recommends "${pkgs[@]}" >/dev/null

echo "==> Java 25 JRE in $JAVA_HOME_DIR"
if [[ ! -x "$JAVA_HOME_DIR/bin/java" ]]; then
  case "$(uname -m)" in
    x86_64) arch=x64 ;;        # OCI E2.1.Micro (AMD)
    aarch64) arch=aarch64 ;;   # OCI Ampere A1
    *) echo "unsupported CPU: $(uname -m)" >&2; exit 1 ;;
  esac
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL -o "$tmp/jre.tar.gz" \
    "https://api.adoptium.net/v3/binary/latest/25/ga/linux/$arch/jre/hotspot/normal/eclipse"
  mkdir -p "$JAVA_HOME_DIR"
  tar xzf "$tmp/jre.tar.gz" -C "$JAVA_HOME_DIR" --strip-components=1
fi
# Make `java` available on PATH for manual runs (does not replace an existing java).
[[ -e /usr/local/bin/java ]] || ln -s "$JAVA_HOME_DIR/bin/java" /usr/local/bin/java
"$JAVA_HOME_DIR/bin/java" -version 2>&1 | head -1

if [[ "$WITH_POSTGRES" == true ]]; then
  echo "==> PostgreSQL low-memory tuning (localhost only)"
  PG_CONF_DIR="$(ls -d /etc/postgresql/*/main | sort -V | tail -1)"
  mkdir -p "$PG_CONF_DIR/conf.d"
  cat > "$PG_CONF_DIR/conf.d/paynexus.conf" <<'EOF'
# PayNexus on a 1 GB VM: keep PostgreSQL around 100 MB.
shared_buffers = 64MB
effective_cache_size = 256MB
work_mem = 2MB
maintenance_work_mem = 32MB
max_connections = 20
listen_addresses = 'localhost'
EOF
  systemctl enable postgresql >/dev/null 2>&1 || true
  systemctl restart postgresql
  echo "    $(sudo -u postgres psql -tAc 'SHOW server_version' 2>/dev/null | head -1 | sed 's/^/PostgreSQL /')"
fi

echo "✓ Runtime ready (Java$( [[ "$WITH_POSTGRES" == true ]] && echo " + PostgreSQL"))"
