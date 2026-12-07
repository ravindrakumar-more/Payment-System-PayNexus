---
paths:
  - "paynexus-api/**"
---

# Backend rules (Spring Boot 4 + Spring Modulith)

## Module layout
- One application module per top-level package under `com.paynexus`: `identity`, `adminmgmt`, `onboarding`,
  `wallet`, `gateway`, `demostore`, `notification`; `shared` is an OPEN module (ids, errors, crypto, security).
- A module's **public API** = types in its base package (service interfaces like `UserAccounts`,
  `InstrumentCatalog`, `WalletOperations`, `CheckoutSessions`, view records, and domain **events**).
- Everything else goes in `<module>.internal` and stays package-private (entities, repositories, controllers,
  DTOs, properties). Never import another module's `internal` package.
- Cross-module side effects use events published with `ApplicationEventPublisher` and consumed with
  `@ApplicationModuleListener` (async, after commit, persisted in `event_publication`).
- Add a module = add a package + `package-info.java` with `@ApplicationModule(displayName = ...)`.

## Code conventions
- Java 25 records for DTOs/events/views; constructor injection; no Lombok; no field injection.
- Entities extend `shared.jpa.AssignedIdEntity` (application-assigned ids like `usr_...` via `Ids.newId`).
  Without it `save()` merges and silently drops later changes.
- Optimistic locking (`@Version`) on mutable aggregates; pessimistic row locks for money movement
  (`WalletRepository.lockByUserId`, `CheckoutSessionRepository.lockById`).
- Errors: throw `ApiException.badRequest/notFound/conflict/unprocessable(code, message)` — stable snake_case `code`.
  Never throw business exceptions through a joined `@Transactional` boundary when the caller must still commit
  (it marks the transaction rollback-only) — return a result instead (see `WalletOperations.tryDebit`).
- Inject `Clock`, never call `Instant.now()` in business code.
- Configuration via `@ConfigurationProperties` records per module (`paynexus.<module>.*`), documented in
  `application.yml` and `docs/CONFIGURATION.md`. **Secrets never get defaults.**
- Schema changes only via a new Flyway migration `V<n>__<module>_<what>.sql`; never edit an applied migration.
  `ddl-auto=validate` must pass.
- Controllers: `/api/v1/**` (JWT users/admins), `/api/v1/admin/**` (ADMIN), `/gateway/v1/**` (merchant API key),
  `/gateway/v1/hosted/**` (customer JWT). Scope every user query by `CurrentUser.id()` — never trust ids from the client.

## Testing
- `ModularityTests` (boundaries + generated docs) and `PlatformFlowIntegrationTest` (real HTTP + Testcontainers).
- New endpoint ⇒ add an integration assertion for the happy path and the main business-rule failure.
- Test credentials are generated at runtime (`@DynamicPropertySource`), never hard-coded.
