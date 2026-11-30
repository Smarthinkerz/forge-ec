# ForgeEC agent status

## Last run
- Started: 2026-11-30 12:40 Muscat (UTC+4)
- State: RUNNING

## Previous run
- Started: 2026-11-30 06:39 Muscat (UTC+4)
- Finished: 2026-11-30 07:02 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: a9da553 (merge of PR #12), CI verify green

## Audited
- npm ci, typecheck (clean), tests (81/81 at start, 96/96 at end), production build (green), lint (23 warnings at start, 1 at end, 0 errors).
- CI on 2985b13 (green) and deployments: none since 2026-06-19 (Railway, f93561b).
- /api/v1 routes and gate, every server action for authorization and org scoping (stores resync and delete are org scoped; no gaps found), README, docs/SECURITY.md, landing copy (en, ar, ja) and plan features against the code, remaining dashes in customer visible strings.

## Fixed and merged
1. PR #8 agent/20261130-api-v1-require-key (5721cca). With the database configured, /api/v1/campaigns and /api/v1/sustainability answered without a key using sample data. They now return 401 (WWW-Authenticate: Bearer) without a valid key; health stays open; sandbox unchanged without a database. OpenAPI lists 401. 4 tests with stubbed fetch.
2. PR #9 agent/20261130-lint-zero-warnings (047dbcd). 22 warnings cleared: unused imports, stale disable, typed third party JSON shapes in store adapters, typed store rows in actions, no any in tests.
3. PR #10 agent/20261130-store-action-authz-tests (5dee3d5). Test seam setOrgResolverForTests in lib/authz. Tests: live connect, resync, delete, list refused for signed out, viewer, editor with zero outbound calls; sandbox open and not persisted. /api/health route test with a sentinel secret.
4. PR #11 agent/20261130-landing-claims (merged). Landing no longer claims every channel unified, 24/7 monitoring, real time optimization, RTL on roadmap, 100+ locales, or "Phase 1 foundation" (en, ar, ja). Test guards it. README counts refreshed.
5. PR #12 agent/20261130-error-copy-dashes (a9da553). Adapter "not implemented" errors (channels, messaging, image, GA4) and one agent rationale rewritten without dashes; test added.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19. Merges do not trigger any deployment.

## Open pull requests
- None.

## Needs Fathi
1. Payments, free plan upgrade: /api/checkout grants any paid plan for free ("simulated") when Tap keys are missing but the Supabase service role is set. Gate simulation behind an explicit flag (for example BILLING_SIMULATE=1), never in production. Not changed.
2. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC. Use processed_webhook_events like the Tap webhook. Not changed.
3. Payments copy: dashes remain in app/checkout/success/page.tsx (simulated notice), lib/billing/providers/index.ts (Stripe and Tap errors) and the billing webhook demo note.
4. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; SSO and performance fee billing are not implemented. Decide: build, relabel as coming soon, or remove. "Upgrade or cancel anytime" on the landing depends on the subscription flow.
5. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
6. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics with their own session. Role aware policies need a production migration.
7. Deploy: Railway has not deployed main since June. Confirm hosting, live URL and auto deploy. Supabase org restore and csb-fra untouched.
8. Production env and integrations: /api/track and /api/webhooks/store need an API key (since PR #1); since PR #8 /api/v1/campaigns and /api/v1/sustainability also need a key once the database is configured. WooCommerce and Magento store URLs must be public https.
9. Multi instance: rate limits (API and AI quota) are in memory per instance. For more than one instance set up Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) and the limiter needs wiring.

## Next steps for the next run (in order)
1. Re check main CI for a9da553 and any deployment of main; if a live URL is known, smoke test /, /login, /dashboard, /api/health, /api/v1/health.
2. Security: CSP header (docs/SECURITY.md lists it as missing); add it in next.config.mjs report only first, with a test on the header set.
3. Security: dependency audit (npm audit --omit=dev) and update vulnerable packages if code only.
4. Tests: settings actions (generateKeyAction, saveBrandingAction) and campaign launch authorization with the new resolver seam; agents action downgrade for viewers.
5. Quality: server action input validation with zod for stores and settings actions (lengths, platform enum).
6. Advertised features: /api-docs Swagger page works offline (no CDN at runtime) and matches the spec; docs/INTEGRATIONS.md matches what is live.
