---
name: pre-commit-check
description: Run PayNexus definition-of-done checks and review the diff before committing or opening a pull request.
---

# Pre-commit and pre-PR checks

Run and report each result; do not claim a check passed without its output:

```bash
./scripts/check-secrets.sh --all
(cd paynexus-api && ./mvnw -q test)
(cd paynexus_ui && npx tsc --noEmit && npx next build)
(cd paynexus_ui && NEXT_PUBLIC_DUMMY_DATA=false npx next build)
```

The backend tests require Docker for Testcontainers PostgreSQL. Review the diff for contract docs, matching
real and dummy UI implementations, documented configuration, secret-free defaults, and new Flyway
migrations rather than edits to applied migrations. Follow the relevant `.github/instructions/` files.
