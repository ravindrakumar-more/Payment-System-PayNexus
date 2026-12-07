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
  *"git add"*)
    # Block explicitly staging an env file (e.g. `git add .env`, `git add paynexus_ui/.env.local`),
    # but not dry runs or .env.example. Broad `git add -A` is covered by .gitignore + the commit scan.
    env_file_re='(^|[[:space:]/])\.env(\.[A-Za-z]+)?([[:space:]]|$)'
    if [[ "$command" != *"--dry-run"* && "$command" =~ $env_file_re && ! "$command" =~ \.env\.example ]]; then
      echo "Blocked: .env files hold secrets and must never be staged." >&2
      exit 2
    fi
    ;;
esac
exit 0
