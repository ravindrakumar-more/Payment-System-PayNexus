---
applyTo: "paynexus-api/**"
---

# Backend rules (Spring Boot 4 and Spring Modulith)

- Each top-level package under `com.paynexus` is a module; `shared` is the open module. A module's public
  API is in its base package. Entities, repositories, controllers, and DTOs belong in `.internal` and stay
  package-private. Never import another module's `.internal` package.
- Communicate cross-module side effects with events published through `ApplicationEventPublisher` and
  consumed by `@ApplicationModuleListener`.
- Use Java 25 records for DTOs, events, and views; constructor injection; no Lombok or field injection.
- Entities extend `shared.jpa.AssignedIdEntity` and use application-assigned IDs. Add `@Version` to mutable
  aggregates. Use pessimistic locks for money movement.
- Use `ApiException` helpers with stable snake_case error codes. Inject `Clock` rather than calling
  `Instant.now()` in business logic.
- Represent currency with `BigDecimal`, never `double`; wallet changes go through `WalletOperations`.
- Bind configuration through module `@ConfigurationProperties`; document new settings in
  `application.yml` and `docs/CONFIGURATION.md`. Never add secret defaults.
- Make schema changes with a new Flyway migration; never edit an applied migration. Keep
  `ddl-auto=validate`.
- Scope user queries by `CurrentUser.id()` and merchant queries by the authenticated merchant identity.
- For a new endpoint, add integration coverage for the happy path and the primary business-rule failure.
  Keep `ModularityTests` green.
