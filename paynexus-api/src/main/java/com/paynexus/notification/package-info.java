/**
 * Notification module: turns domain events from every other module into transactional emails.
 * Listeners run asynchronously after the publishing transaction commits; the Modulith event publication
 * registry retries incomplete deliveries on restart.
 */
@org.springframework.modulith.ApplicationModule(displayName = "Notifications")
package com.paynexus.notification;
