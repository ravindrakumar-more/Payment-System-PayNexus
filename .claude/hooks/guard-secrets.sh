#!/usr/bin/env bash
# Claude Code PreToolUse hook (Bash): runs the secret scanner before any `git commit`.
# Exit code 2 blocks the tool call and shows stderr to Claude.
input="$(cat)"
command="$(printf '%s' "$input" | sed -n 's/.*"command"[[:space:]]*:[[:space:]]*"\(.*\)".*/\1/p' | head -1)"

case "$command" in
  *"git commit"*)
    if ! out="$("$CLAUDE_PROJECT_DIR/scripts/check-secrets.sh" --staged 2>&1)"; then
      echo "Commit blocked by .claude/hooks/guard-secrets.sh:" >&2
      echo "$out" >&2
      exit 2
    fi
    ;;
  *"git add"*".env"*)
    if [[ "$command" != *".env.example"* ]]; then
      echo "Blocked: .env files hold secrets and must never be staged." >&2
      exit 2
    fi
    ;;
esac
exit 0
