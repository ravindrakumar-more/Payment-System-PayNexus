#!/usr/bin/env bash
# Starts PayNexus on the VM and waits until it is ready.  Usage: /techravi-apps/start.sh
# Runs through systemd (service "paynexus"), so it also starts on boot and restarts after a crash.
# Config: /techravi-apps/env/paynexus.env   Jar: /techravi-apps/paynexus-api.jar
set -euo pipefail
SERVICE=paynexus
HEALTH_URL=http://127.0.0.1:8080/actuator/health/readiness

[[ -f /techravi-apps/paynexus-api.jar ]] || { echo "No jar in /techravi-apps — deploy one first." >&2; exit 1; }
if systemctl is-active --quiet "$SERVICE"; then
  echo "PayNexus is already running (use restart.sh to restart)."
  exit 0
fi
sudo systemctl start "$SERVICE"
echo -n "Starting PayNexus (can take 1–3 min on 1 OCPU) "
for _ in $(seq 1 60); do
  if curl -fsS --max-time 3 "$HEALTH_URL" 2>/dev/null | grep UP >/dev/null; then echo; echo "✓ PayNexus is UP"; exit 0; fi
  systemctl is-failed --quiet "$SERVICE" && break
  echo -n "."; sleep 5
done
echo; echo "✗ Not ready. Recent logs:" >&2
sudo journalctl -u "$SERVICE" -n 40 --no-pager >&2
exit 1
