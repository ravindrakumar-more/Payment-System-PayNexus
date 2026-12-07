---
name: add-api-endpoint
description: Add or change a PayNexus REST endpoint end-to-end, including API contract, Spring backend, UI live and dummy clients, and tests.
---

# Add or change an API endpoint

Work contract-first:

1. **Contract:** Update `docs/api/UI_BACKEND_API.md` for `/api/v1` or
   `docs/api/PAYMENT_GATEWAY_API.md` for `/gateway/v1`. Specify path, authentication, request/response,
   errors, and business rules. Follow `.github/instructions/api-contract.instructions.md`.
2. **Backend:** Implement within the owning module's `.internal` package. Use validated request/response
   records, transactional service logic, `CurrentUser.id()` or `CurrentUser.requireMerchant()` for scoping,
   and `ApiException` for errors. Update path security only if adding a new path family. Publish a base
   package event and handle it with `@ApplicationModuleListener` when another module needs to react. Add a
   new Flyway migration for schema changes.
3. **Tests:** Add happy-path and main business-rule-failure assertions to `PlatformFlowIntegrationTest`.
   Run `cd paynexus-api && ./mvnw test`.
4. **UI:** Update `lib/types.ts`, `PayNexusApi` in `lib/apiClient.ts`, and both `lib/realApi.ts` and
   `lib/dummyApi.ts`; then update any page or component. Keep dummy rules and errors aligned.
5. Update `docs/CONFIGURATION.md` for new settings, run `./scripts/check-secrets.sh`, and validate the UI
   with `npx tsc --noEmit && npx next build`.
