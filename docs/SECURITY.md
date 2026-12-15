# Security & compliance notes

ForgeEC is built with a SOC2-readiness posture (not a certification claim).

## Implemented
- **Multi-tenant isolation** — every business table is org-scoped with Postgres RLS; access requires membership (`my_org_ids()`).
- **AuthN/Z** — Supabase Auth; role-based access control (`lib/rbac`) with five roles.
- **API auth** — Bearer API keys; only a SHA-256 hash is stored, raw key shown once. With the database connected, `/api/v1/campaigns` and `/api/v1/sustainability` answer 401 without a valid key, and 503 when the key cannot be checked because the database is down; `/api/v1/health` stays open for uptime checks.
- **Rate limiting** — `lib/security/ratelimit` (in-memory; Upstash-ready) applied to the public API. Live store connects and resyncs are capped at 30 per organization per hour (10 per client address on an open demo deployment without a database) in `lib/stores/limits`, checked before any request to the store.
- **Sign in and sign up limits** — `lib/security/auth-limits`: sign in 10 attempts per 15 minutes per client address and per account (email kept only as a hash), sign up 5 per hour per client address, checked before Supabase Auth is called (Supabase itself only sees the server's address).
- **Auth error codes** — `lib/auth-errors`: sign in and sign up failures return a fixed code translated on the login form (en, ar, ja), never raw Supabase text. Sign up never says an address is already registered (no account enumeration).
- **Password reset** — `/forgot-password` sends a Supabase reset link (5 requests per hour per client address, 3 per account) and answers the same whether or not the address has an account. The link returns through `/auth/callback?flow=recovery` to `/reset-password`, which needs the session the link created; new passwords are limited to 10 submissions per 15 minutes per address. Supabase must list `<app url>/auth/callback` as an allowed redirect URL.
- **Change password** — Settings shows a password card when Supabase is configured. The current password is checked with Supabase before `updateUser` saves the new one, so an open session alone cannot change it. Attempts are limited to 5 per 15 minutes per user and 10 per client address, before Supabase is called; errors reach the form as fixed codes (en, ar, ja).
- **Other sessions** — after a password change in Settings or a password reset, every other session of that user is signed out (Supabase `signOut({ scope: "others" })`); the current browser stays signed in. Settings also has a "Sign out other devices" button (5 per 15 minutes per user). If the revoke fails after a password change, the form says so and points to the button. The header Sign out ends only the current browser's session (`signOut({ scope: "local" })`), so signing out on one device does not sign the user out everywhere.
- **Client address** — `lib/security/client-ip` keys rate limits and the AI spend guard on the x-forwarded-for entry added by our own proxy (counted from the right, `TRUSTED_PROXY_HOPS`, default 1), never the client controlled leftmost entry.
- **Input validation** — Zod on all API/webhook inputs.
- **Webhook integrity** — billing webhook verifies an HMAC-SHA256 over the raw body (constant-time), idempotent on `event_id`.
- **Transport/security headers** — HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy (`next.config.mjs`).
- **Content Security Policy** — `lib/security/csp.mjs`. Enforced: `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`. The full policy (scripts, styles, images, connections) is sent as `Content-Security-Policy-Report-Only` until it has been checked on the live site, then it can be promoted to enforcing.
- **Observability** — structured JSON logging + Sentry-ready error capture (`lib/observability`).
- **Secrets** — provider keys are server-side env only; never sent to the client.

## Before production (hardening checklist)
- Verify native provider webhook signatures (Stripe-Signature, Tap, Shopify HMAC).
- Move rate limiting + idempotency to Redis for multi-instance deploys.
- Promote the report only CSP to enforcing (ideally with nonces instead of `'unsafe-inline'`), add dependency scanning, and audit-log retention policies.
- GDPR/CCPA: data export + deletion flows, DPA, cookie consent.
- Penetration test + load test before GA.
