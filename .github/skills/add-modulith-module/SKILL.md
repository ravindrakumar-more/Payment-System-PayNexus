---
name: add-modulith-module
description: Create a Spring Modulith module in paynexus-api with public API, internals, events, configuration, migration, and tests.
---

# Add a Spring Modulith module

1. Create `com.paynexus.<module>` with a `package-info.java` annotated using
   `@ApplicationModule(displayName = "...")`.
2. Keep the module's public API small and in the base package: service interfaces, view records, and event
   records.
3. Put entities, repositories, service implementations, controllers, and DTOs in
   `com.paynexus.<module>.internal`; keep implementation types package-private. Entities extend
   `shared.jpa.AssignedIdEntity`. Bind configuration with a module `@ConfigurationProperties` record.
4. Depend only on other modules' public base packages and `shared`. Avoid cycles; use events and
   `@ApplicationModuleListener` for reactions.
5. Add a new Flyway migration when needed. Document configuration in `application.yml` and
   `docs/CONFIGURATION.md`.
6. Update the module list in `PaynexusApplication` and `docs/ARCHITECTURE.md`.
7. Run `cd paynexus-api && ./mvnw test`; confirm `ModularityTests.verifiesModuleBoundaries` passes.
