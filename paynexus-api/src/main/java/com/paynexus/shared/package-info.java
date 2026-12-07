/**
 * Cross-cutting building blocks shared by every module (ids, errors, crypto, security, config).
 * Declared OPEN so its sub-packages may be used by all modules.
 */
@org.springframework.modulith.ApplicationModule(type = org.springframework.modulith.ApplicationModule.Type.OPEN)
package com.paynexus.shared;
