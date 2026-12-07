/**
 * Runtime configuration (all values are inlined at build time by Next.js).
 *
 * NEXT_PUBLIC_DUMMY_DATA = 'true' (default) -> everything is simulated in the
 *                                              browser (lib/dummyApi.ts)
 * NEXT_PUBLIC_DUMMY_DATA = 'false'          -> real calls to the Spring Boot API
 *                                              (lib/realApi.ts)
 */
export const DUMMY_MODE = (process.env.NEXT_PUBLIC_DUMMY_DATA ?? 'true') !== 'false';

/** Platform API — see docs/api/UI_BACKEND_API.md */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8080/api/v1';

/** Payment gateway — see docs/api/PAYMENT_GATEWAY_API.md (UI only uses /hosted/*) */
export const PAYMENT_API_BASE =
  process.env.NEXT_PUBLIC_PAYMENT_API_BASE_URL ?? 'http://localhost:8080/gateway/v1';

/**
 * Demo account password. Not committed anywhere: set NEXT_PUBLIC_DEMO_PASSWORD in .env.local (see
 * .env.example). Dummy mode seeds its demo users with it; live mode must match the backend's
 * PAYNEXUS_SEED_DEMO_PASSWORD. When empty, demo hints and "Fill demo" buttons are hidden.
 */
export const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? '';
export const DEMO_USER_EMAIL = 'demo@paynexus.com';
export const DEMO_ADMIN_EMAIL = 'admin@paynexus.com';

/* ---- Business rules mirrored by the dummy backend ---- */

/** Wallet credit granted when a user's first payment method is approved. */
export const WALLET_INITIAL_CREDIT = 50_000;
export const FUND_REQUEST_MIN = 100;
export const FUND_REQUEST_MAX = 100_000;
/** Pending fund requests are auto-approved after this long (backend default PT1H). */
export const FUND_AUTO_APPROVE_AFTER_MS = 60 * 60 * 1000;
export const DAILY_LIMIT_MIN = 500;
export const DAILY_LIMIT_MAX = 1_000_000;
/** Checkout sessions expire after 30 minutes. */
export const CHECKOUT_SESSION_TTL_MS = 30 * 60 * 1000;
/** Amounts whose integer rupee part ends with this suffix are declined. */
export const DECLINE_AMOUNT_SUFFIX = '01';
/** Admin invites are valid for 72h. */
export const ADMIN_INVITE_TTL_MS = 72 * 60 * 60 * 1000;
