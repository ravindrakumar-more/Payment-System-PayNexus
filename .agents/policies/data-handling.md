# Policy: payment & personal data handling

PayNexus is a learning/demo platform, but it follows PCI-DSS-style habits so the code is safe to copy.

- **PAN (card number)**: validated (16 digits + Luhn), stored only AES-256-GCM encrypted
  (`payment_method_requests.card_number_enc`), plus `card_last4` and brand for display. Never returned by any
  API, never logged, never put in events or emails.
- **CVV**: validated on submission and **discarded** — never stored, logged or forwarded.
- **Gateway** sees only instrument ids and masked labels (`Visa •• 4242`), never card data.
- **Personal data** (name, email, phone) appears only in the owner's views, admin views and transactional
  emails. Merchants see `userId` and payment data, not the customer's phone.
- **Money**: `numeric(19,2)` / `BigDecimal`; every balance change writes an immutable `wallet_ledger` row with
  `balance_after`; balances can never go negative (DB check constraint + locked debit).
- **Retention**: no deletion API yet — document any new personal-data field in `docs/ARCHITECTURE.md`.
