package com.paynexus;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

/** Fails the build when a module reaches into another module's internals or modules form a cycle. */
class ModularityTests {

    private final ApplicationModules modules = ApplicationModules.of(PaynexusApplication.class);

    @Test
    void verifiesModuleBoundaries() {
        modules.verify();
    }

    @Test
    void writesModuleDocumentation() {
        // Generates PlantUML component diagrams + module canvases into target/spring-modulith-docs
        new Documenter(modules).writeDocumentation();
    }
}
