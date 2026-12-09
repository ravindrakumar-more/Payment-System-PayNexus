#!/usr/bin/env bash
# Builds ONE runnable jar (static Next.js UI + Spring Boot API) on your dev machine — no Docker needed.
# Mirrors the repository-root Dockerfile: UI is exported as static files, copied into Maven's generated
# target/classes/static directory, then packaged into the Spring Boot jar. Source resources are untouched.
#
#   ./oci-deploy/build-jar.sh              # npm ci + UI export + mvn package
#   ./oci-deploy/build-jar.sh --no-install # reuse existing paynexus_ui/node_modules
#
# Output: oci-deploy/dist/paynexus-api.jar  (git-ignored; copy it to the server with deploy.sh)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UI_DIR="$ROOT/paynexus_ui"
API_DIR="$ROOT/paynexus-api"
CLASSES_STATIC_DIR="$API_DIR/target/classes/static"
DIST_DIR="$ROOT/oci-deploy/dist"
INSTALL=true

for arg in "$@"; do
  case "$arg" in
    --no-install) INSTALL=false ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 1 ;;
  esac
done

command -v npm >/dev/null || { echo "npm is required" >&2; exit 1; }

# The API needs JDK 25. If the default java is older, pick an installed JDK 25 (macOS java_home).
java_major() { "$1" -version 2>&1 | awk -F'"' '/version/{split($2,v,"."); print v[1]; exit}'; }
if [[ -z "${JAVA_HOME:-}" || "$(java_major "$JAVA_HOME/bin/java")" -lt 25 ]]; then
  if [[ "$(java_major java 2>/dev/null || echo 0)" -lt 25 ]]; then
    if [[ -x /usr/libexec/java_home ]] && jh="$(/usr/libexec/java_home -v 25 2>/dev/null)"; then
      export JAVA_HOME="$jh"
    else
      echo "JDK 25 is required: install it or set JAVA_HOME to a JDK 25." >&2
      exit 1
    fi
  else
    unset JAVA_HOME
  fi
fi
echo "Using Java: $( ( [[ -n "${JAVA_HOME:-}" ]] && "$JAVA_HOME/bin/java" -version || java -version ) 2>&1 | head -1)"

echo "==> 1/3 Building static UI (live API mode, same-origin URLs)"
cd "$UI_DIR"
if [[ "$INSTALL" == true || ! -d node_modules ]]; then
  npm ci --no-audit --no-fund
fi
rm -rf out
NEXT_OUTPUT=export \
NEXT_PUBLIC_DUMMY_DATA=false \
NEXT_PUBLIC_API_BASE_URL=/api/v1 \
NEXT_PUBLIC_PAYMENT_API_BASE_URL=/gateway/v1 \
NEXT_PUBLIC_DEMO_PASSWORD="${UI_DEMO_PASSWORD:-}" \
NEXT_TELEMETRY_DISABLED=1 \
  npm run build
[[ -f out/index.html ]] || { echo "UI export failed: out/index.html missing" >&2; exit 1; }

echo "==> 2/3 Preparing Maven output and copying static UI"
cd "$API_DIR"
./mvnw -B -q clean process-resources
mkdir -p "$CLASSES_STATIC_DIR"
cp -R "$UI_DIR/out/." "$CLASSES_STATIC_DIR/"

echo "==> 3/3 Packaging Spring Boot jar (tests skipped: they need Docker/Testcontainers)"
./mvnw -B -q package -DskipTests

JAR="$API_DIR/target/paynexus-api.jar"
[[ -f "$JAR" ]] || { echo "jar not found: $JAR" >&2; exit 1; }
if ! unzip -l "$JAR" | grep "BOOT-INF/classes/static/index.html" >/dev/null; then
  echo "jar does not contain the UI (BOOT-INF/classes/static/index.html)" >&2
  exit 1
fi

mkdir -p "$DIST_DIR"
cp "$JAR" "$DIST_DIR/paynexus-api.jar"
echo
echo "✓ Built $(du -h "$DIST_DIR/paynexus-api.jar" | cut -f1)  $DIST_DIR/paynexus-api.jar"
echo "  Next: ./oci-deploy/deploy.sh ubuntu@<VM_IP> [-i ~/.ssh/key]"
