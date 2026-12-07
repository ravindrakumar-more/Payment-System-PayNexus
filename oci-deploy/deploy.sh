#!/usr/bin/env bash
# Copies the jar built by build-jar.sh to the VM, restarts the service and waits until it is healthy.
#
#   ./oci-deploy/deploy.sh ubuntu@<VM_IP> --setup [-i ~/.ssh/key] [--public-url http://<VM_IP>:8080]  # first time
#   ./oci-deploy/deploy.sh ubuntu@<VM_IP> [-i ~/.ssh/key]                                              # updates
#   ./oci-deploy/deploy.sh ubuntu@<VM_IP> --rollback                                                   # previous jar
#
# VM layout: /techravi-apps/paynexus-api.jar (latest), /techravi-apps/env/paynexus.env, {start,stop,restart}.sh.
# The previous jar is kept as /techravi-apps/paynexus-api.jar.prev. Note: a rollback does not undo
# Flyway migrations already applied by the newer version.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
JAR="$ROOT/oci-deploy/dist/paynexus-api.jar"
HOST=""
SETUP=false
ROLLBACK=false
PUBLIC_URL=""
SSH_OPTS=(-o ServerAliveInterval=30)

while [[ $# -gt 0 ]]; do
  case "$1" in
    --setup) SETUP=true; shift ;;
    --rollback) ROLLBACK=true; shift ;;
    --public-url) PUBLIC_URL="${2:-}"; shift 2 ;;
    -i) SSH_OPTS+=(-i "${2:-}"); shift 2 ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    -*) echo "unknown option: $1" >&2; exit 1 ;;
    *) HOST="$1"; shift ;;
  esac
done
[[ -n "$HOST" ]] || { echo "usage: $0 user@host [--setup] [-i key] [--public-url URL] [--rollback]" >&2; exit 1; }

remote() { ssh "${SSH_OPTS[@]}" "$HOST" "$@"; }

if [[ "$SETUP" == true ]]; then
  # Default public URL: the SSH host's address on port 8080.
  [[ -z "$PUBLIC_URL" ]] && PUBLIC_URL="http://${HOST#*@}:8080"
  echo "==> Running one-time VM setup on $HOST (public URL $PUBLIC_URL)"
  remote 'rm -rf /tmp/paynexus-setup && mkdir -p /tmp/paynexus-setup'
  scp "${SSH_OPTS[@]}" "$ROOT"/oci-deploy/{setup-vm,env-setup,start,stop,restart}.sh "$HOST:/tmp/paynexus-setup/"
  url_arg=""
  [[ -n "$PUBLIC_URL" ]] && url_arg="--public-url $(printf '%q' "$PUBLIC_URL")"
  ssh -t "${SSH_OPTS[@]}" "$HOST" "sudo bash /tmp/paynexus-setup/setup-vm.sh $url_arg && rm -rf /tmp/paynexus-setup"
fi

if [[ "$ROLLBACK" == true ]]; then
  echo "==> Rolling back to previous jar"
  remote 'set -e; test -f /techravi-apps/paynexus-api.jar.prev || { echo "no previous jar" >&2; exit 1; }
          sudo cp -p /techravi-apps/paynexus-api.jar.prev /techravi-apps/paynexus-api.jar
          sudo systemctl restart paynexus'
else
  [[ -f "$JAR" ]] || { echo "No jar at $JAR — run ./oci-deploy/build-jar.sh first." >&2; exit 1; }
  echo "==> Uploading $(du -h "$JAR" | cut -f1) jar to $HOST"
  scp "${SSH_OPTS[@]}" "$JAR" "$HOST:/tmp/paynexus-api.jar.new"
  scp "${SSH_OPTS[@]}" "$ROOT"/oci-deploy/{start,stop,restart}.sh "$HOST:/tmp/"
  echo "==> Installing into /techravi-apps and restarting"
  # Only copies files into the existing admin-created folders; the folders themselves are never changed.
  remote 'set -e
          test -d /techravi-apps || { echo "/techravi-apps does not exist on the VM" >&2; exit 1; }
          place() { sudo cp "$1" "$2"; sudo chown --reference=/techravi-apps "$2"; sudo chmod "$3" "$2"; }
          cd /techravi-apps
          if [ -f paynexus-api.jar ]; then sudo cp -p paynexus-api.jar paynexus-api.jar.prev; fi
          place /tmp/paynexus-api.jar.new /techravi-apps/paynexus-api.jar 644
          for f in start.sh stop.sh restart.sh; do place /tmp/$f /techravi-apps/$f 755; rm -f /tmp/$f; done
          rm -f /tmp/paynexus-api.jar.new
          sudo systemctl restart paynexus'
fi

echo "==> Waiting for readiness (first start with migrations can take 1–3 min on 1 OCPU)"
for i in $(seq 1 60); do
  if remote 'curl -fsS --max-time 3 http://127.0.0.1:8080/actuator/health/readiness' 2>/dev/null | grep -q UP; then
    echo "✓ PayNexus is UP on $HOST (port 8080)"
    exit 0
  fi
  sleep 5
done

echo "✗ Not healthy after 5 minutes. Last log lines:" >&2
remote 'sudo journalctl -u paynexus -n 60 --no-pager' >&2 || true
echo "Roll back with: $0 $HOST --rollback" >&2
exit 1
