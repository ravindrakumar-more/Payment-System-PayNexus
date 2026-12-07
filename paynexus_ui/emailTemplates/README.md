# PayNexus — Email Templates

Branded transactional email templates for the platform (blue `#1d4ed8` / orange `#f97316`).

## How they work

- `_layout.html` is the shared shell (logo bar, footer, base styling). The Spring Boot
  backend inserts each template's body into the `{{BODY}}` placeholder and fills
  `{{SUBJECT}}`, `{{HEADER_TAGLINE}}` and `{{YEAR}}`.
- All templates use table-based HTML + inline styles for maximum email-client
  compatibility (Gmail, Outlook, Apple Mail).
- Every placeholder uses `{{NAME}}` and is replaced server-side (simple
  `String.replace` or Thymeleaf fragments).

## Template index

| File | Use case | Trigger point |
|------|----------|---------------|
| `01-email-verification.html` | Verify email address | User completes registration |
| `02-request-received.html` | Confirm payment-method request | User submits card / UPI request |
| `03-request-approved.html` | Request approved, method live | Admin approves |
| `04-request-rejected.html` | Request rejected + reason | Admin rejects |
| `05-payment-receipt-success.html` | Payment receipt | Payment succeeds |
| `06-payment-failed.html` | Payment failed + retry | Payment fails |
| `07-admin-new-request.html` | Notify admins of pending request | User submits request |
| `08-welcome.html` | Welcome after verification | Email verified successfully |

## Extra variables used

- `{{DASHBOARD_URL}}` — deep link to the user dashboard
- `{{ADMIN_CONSOLE_URL}}` — deep link to the admin console
- `{{RECEIPT_URL}}` / `{{RETRY_URL}}` — transaction / retry deep links
- `{{EXPIRES_IN}}` — verification link TTL, e.g. "24 hours"

> In **dummy-data mode** (`NEXT_PUBLIC_DUMMY_DATA=true`) no emails are actually sent;
> the UI simulates the flow and surfaces the verification token directly on screen.
