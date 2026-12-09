# Policy: git, review & definition of done

- Branch from `main`; never force-push `main`. Commit messages: imperative summary
  (`gateway: add partial refund webhooks`), body explaining *why*.
- A change is **done** when:
  1. `cd paynexus-api && ./mvnw test` is green (includes `ModularityTests`),
  2. `cd paynexus_ui && npx tsc --noEmit && npx next build` succeeds,
  3. `docs/api/*` and `docs/CONFIGURATION.md` reflect any contract/config change,
  4. both UI modes (dummy + live) work for the touched flow,
  5. `./scripts/check-secrets.sh` passes.
- Dependencies: prefer Spring Boot–managed versions; pin anything else in `pom.xml` properties; no
  milestone/RC versions on `main`.
- Database: additive Flyway migrations only; destructive changes need a two-step migration.
