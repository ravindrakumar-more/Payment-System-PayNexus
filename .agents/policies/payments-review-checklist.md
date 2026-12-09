# Payments Review Checklist

Use this checklist when reviewing PayNexus changes touching money movement, payments, refunds, wallet, auth,
or card data for correctness and security bugs (in `wallet/`, `gateway/`, `onboarding/`, or `shared/security`).
Report concrete bugs only, each with `file:line`, the failure scenario, and a fix.

Check in particular:
- Double spend / races: wallet debits under `lockByUserId`, session pay under `lockById`, optimistic locks.
- Transaction semantics: business exceptions thrown through joined `@Transactional` proxies (rollback-only),
  events published inside the committing transaction, outbox rows written in the same transaction.
- Money: `BigDecimal` scale 2, no `double`, refunds <= refundable, balances never negative, ledger rows written.
- Authorization: user data scoped by JWT subject, merchant data by merchant id, admin paths, 404 for others' objects.
- Secrets/card data: nothing logged or returned, CVV never stored, secrets never defaulted in config.
- Gateway contract: additive changes only, documented error codes, signatures verified in constant time.

Read `GEMINI.md`, `paynexus-api/GEMINI.md`, `docs/api/GEMINI.md`, and `.agents/policies/` first.
