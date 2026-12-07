#!/usr/bin/env bash
# Restarts PayNexus on the VM (e.g. after editing /techravi-apps/env/paynexus.env or copying a new jar
# into /techravi-apps).  Usage: /techravi-apps/restart.sh
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
"$DIR/stop.sh"
"$DIR/start.sh"
