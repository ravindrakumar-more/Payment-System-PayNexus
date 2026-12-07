---
name: add-api-endpoint
description: Add or change a PayNexus REST endpoint end-to-end (contract doc, Spring controller/service, UI real + dummy client, tests). Use whenever an /api/v1 or /gateway/v1 endpoint is added or its request/response changes.
---

# Add / change an API endpoint

Work contract-first, in this order:

1. **Contract** — edit `docs/api/UI_BACKEND_API.md` (`/api/v1`) or `docs/api/PAYMENT_GATEWAY_API.md`
   (`/gateway/v1`): path, auth, request, response, error `code`s, business rules. Gateway changes must be
   additive (see `.claude/rules/api-contract.md`).
2. **Backend** (`paynexus-api`), inside the owning module's `internal` package:
   - request/response records in `<Module>Dtos` with Bean Validation annotations,
   - logic in the module service (`@Transactional`), scoped by `CurrentUser.id()` /
     `CurrentUser.requireMerchant()`; errors via `ApiException`,
   - controller method with `@Operation(summary=...)`; path security is in `shared/security/SecurityConfig`
     (only touch it for a new path family),
   - if another module must react, publish an event record in the module's base package and listen with
     `@ApplicationModuleListener`,
   - schema change ⇒ new Flyway migration.
3. **Tests** — add assertions to `PlatformFlowIntegrationTest` (happy path + main failure);
   run `cd paynexus-api && ./mvnw test`.
4. **UI** (`paynexus_ui`):
   - types in `lib/types.ts`, method on `PayNexusApi` in `lib/apiClient.ts`,
   - real implementation in `lib/realApi.ts`, **and** simulation in `lib/dummyApi.ts` (same rules & messages),
   - page/component; run `npx tsc --noEmit && npx next build`.
5. `./scripts/check-secrets.sh` and update `docs/CONFIGURATION.md` if new config was added.
