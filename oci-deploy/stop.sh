#!/usr/bin/env bash
# Stops PayNexus on the VM (graceful shutdown).  Usage: /techravi-apps/stop.sh
# It stays stopped until start.sh is run — or the VM reboots (the service is enabled at boot;
# run "sudo systemctl disable paynexus" to keep it off across reboots).
set -euo pipefail
SERVICE=paynexus

if ! systemctl is-active --quiet "$SERVICE"; then
  echo "PayNexus is not running."
  exit 0
fi
sudo systemctl stop "$SERVICE"
echo "✓ PayNexus stopped"
