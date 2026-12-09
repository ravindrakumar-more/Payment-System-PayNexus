---
name: add-modulith-module
description: Create a new Spring Modulith application module in paynexus-api (package layout, public API, events, config, migration, tests). Use when adding a new bounded capability such as KYC, disputes or settlements.
---

# Add a Spring Modulith module

1. Package `com.paynexus.<module>` with `package-info.java`:
   ```java
   @org.springframework.modulith.ApplicationModule(displayName = "Disputes")
   package com.paynexus.disputes;
   ```
2. **Public API** (base package): a service interface other modules may call, view records, and event
   records (`DisputeOpened`, ...). Keep it small.
3. **Internals** (`com.paynexus.<module>.internal`, package-private): entities extending
   `shared.jpa.AssignedIdEntity`, repositories, service implementing the API, controllers, DTOs,
   `@ConfigurationProperties("paynexus.<module>") record <Module>Properties`.
4. Dependencies: only on other modules' base packages and `shared`. No cycles — prefer events for
   "tell others something happened". `@ApplicationModuleListener` for reactions.
5. Flyway `V<n>__<module>.sql`; config keys in `application.yml` + `docs/CONFIGURATION.md`.
6. Add to the module list in `PaynexusApplication` javadoc and `docs/ARCHITECTURE.md`.
7. `./mvnw test` — `ModularityTests.verifiesModuleBoundaries` must pass; diagrams are regenerated in
   `target/spring-modulith-docs`.
