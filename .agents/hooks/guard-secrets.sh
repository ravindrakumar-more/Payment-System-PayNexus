#!/usr/bin/env bash
# Antigravity PreToolUse hook:
# 1. Blocks reading/writing/editing .env or .env.local (except .env.example).
# 2. Blocks `git add` on .env files and runs scripts/check-secrets.sh --staged before `git commit`.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

REPO_ROOT="$REPO_ROOT" python3 -c '
import json, os, re, subprocess, sys

try:
    payload = json.load(sys.stdin)
except Exception:
    print(json.dumps({"decision": "ask"}))
    sys.exit(0)

tool_call = payload.get("toolCall") or {}
tool_name = tool_call.get("name", "")
args = tool_call.get("args") or {}

def deny(reason: str) -> None:
    print(json.dumps({"decision": "deny", "reason": reason}))
    sys.exit(0)

# 1. Guard .env / .env.local for file tools
if tool_name in ("read_file", "write_file", "edit_file"):
    path = args.get("Path", "") or args.get("path", "")
    base = os.path.basename(path)
    if re.match(r"^\.env(\.[A-Za-z0-9_-]+)?$", base) and base != ".env.example":
        deny(f"Blocked by .agents/hooks/guard-secrets.sh: {base} holds secrets and must never be read or edited.")

# 2. Guard run_command for git commit / git add
if tool_name == "run_command":
    cmd = args.get("CommandLine", "") or ""
    workspace_paths = payload.get("workspacePaths") or []
    repo_root = workspace_paths[0] if workspace_paths else os.environ["REPO_ROOT"]

    if "git commit" in cmd:
        script = os.path.join(repo_root, "scripts", "check-secrets.sh")
        if os.path.exists(script):
            res = subprocess.run([script, "--staged"], capture_output=True, text=True)
            if res.returncode != 0:
                out = (res.stdout + "\n" + res.stderr).strip()
                deny(f"Commit blocked by .agents/hooks/guard-secrets.sh:\n{out}")

    if "git add" in cmd and "--dry-run" not in cmd:
        if re.search(r"(^|[\s/])\.env(\.[A-Za-z]+)?(\s|$)", cmd) and ".env.example" not in cmd:
            deny("Blocked by .agents/hooks/guard-secrets.sh: .env files hold secrets and must never be staged.")

print(json.dumps({"decision": "ask"}))
'
