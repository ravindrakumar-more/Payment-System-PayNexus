---
name: pre-commit-check
description: Run the PayNexus definition-of-done checks (backend tests incl. module boundaries, UI typecheck/build, secret scan) before committing or opening a PR.
---

# Pre-commit / pre-PR check

Run and report each result (do not claim success without output):

```bash
./scripts/check-secrets.sh --all
(cd paynexus-api && ./mvnw -q test)                       # Docker must be running (Testcontainers)
(cd paynexus_ui && npx tsc --noEmit && npx next build)
(cd paynexus_ui && NEXT_PUBLIC_DUMMY_DATA=false npx next build)
```

Then review the diff against `.agents/policies/git-and-review.md` and `GEMINI.md` (`paynexus-api/GEMINI.md`,
`paynexus_ui/GEMINI.md`, `docs/api/GEMINI.md`):
contract docs updated? both UI API implementations updated? new config documented with empty secret
defaults? new Flyway migration instead of editing an old one?
