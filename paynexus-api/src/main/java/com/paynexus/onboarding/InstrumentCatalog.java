package com.paynexus.onboarding;

import java.util.List;
import java.util.Optional;

/** Onboarding's API for the gateway: look up approved instruments. */
public interface InstrumentCatalog {

    Optional<InstrumentView> find(String instrumentId);

    List<InstrumentView> activeForUser(String userId);
}
