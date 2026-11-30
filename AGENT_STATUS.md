# ForgeEC agent status

## Current run
- Started: 2026-11-30 18:39 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-11-30 12:40 Muscat (UTC+4)
- Finished: 2026-11-30 13:06 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 14c6d33 (merge of PR #18)

## Audited
- npm ci, typecheck (clean), lint (0 errors, 1 warning in billing), tests (96/96 at start, 132/132 at end), production build (green).
- Main CI on a9da553 (green). Deployments: none since 2026-06-19 (Railway, f93561b). No live URL known.
- npm audit --omit=dev: 1 critical and 5 high at start (next, postcss, nanoid, source-map-js, zod); 0 at end.
- CSP and security headers, /api-docs asset loading, settings, campaign and agent server actions for authorization and input validation, checkout server action.

## Fixed and merged
1. PR #13 agent/20261130-deps-security (700bf9d). next and eslint-config-next 15.5.19 to 15.5.29 (server action DoS, image optimizer RCE, cache poisoning, SSRF advisories), postcss 8.5.34 with an override for the copy under next, nanoid and source-map-js patched. tests/deps.test.ts guards minimum versions from the lockfile.
2. PR #14 agent/20261130-csp-header (754468f). lib/security/csp.mjs: enforced CSP frame-ancestors none, object-src none, base-uri self; full policy sent as Content-Security-Policy-Report-Only (allows unpkg for Swagger and the Supabase origin). Chromium on a production build: 0 violations on /, /login, /dashboard. 5 tests.
3. PR #15 agent/20261130-action-input-validation (9c6ef73). zod validation for launchCampaignAction (channel and objective enums, budget positive and at most 1,000,000, ISO currency, clipped name and audience) and saveBrandingAction (name 1 to 80, accent #rrggbb); API key names clipped. Campaigns screen keeps the draft if a launch is rejected. 14 authz and validation tests.
4. PR #16 agent/20261130-zod4 (8591909). zod 3.25.76 to 4.6.7 (GHSA-mrhx-c7xc-m3w5). Only change needed: z.record with explicit key schema in lib/ingest/handlers.ts. npm audit --omit=dev now 0.
5. PR #17 agent/20261130-api-docs-sri (8052121). /api-docs pinned to swagger-ui-dist 5.35.0 with sha384 SRI and crossOrigin; fallback link to /api/v1/openapi.json if the viewer cannot load. Chromium: renders with hashes enforced; fallback shows with CDN blocked. 4 tests.
6. PR #18 agent/20261130-agent-action-authz (14c6d33). runAgentAction rejects unknown autonomy levels. Test seam moved into getOrgContext (setOrgContextForTests); authz.setOrgResolverForTests delegates to it. Tests: viewer, analyst, editor downgraded to suggest with nothing applied.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19. Merges do not trigger any deployment.

## Open pull requests
- None.

## Needs Fathi
1. Payments, free plan upgrade: /api/checkout grants any paid plan for free ("simulated") when Tap keys are missing but the Supabase service role is set. Gate simulation behind an explicit flag (for example BILLING_SIMULATE=1), never in production. Not changed.
2. Payments, NEW: the startCheckout server action (app/(app)/settings/actions.ts) has no authorization. With Stripe or Tap configured, a signed out caller can create provider checkout sessions that are not tied to an org. Suggest authorize("billing.manage" or settings.manage) and passing the org id into the session metadata. Not changed (payments).
3. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC. Use processed_webhook_events like the Tap webhook. Not changed.
4. Payments copy: dashes remain in app/checkout/success/page.tsx (simulated notice), lib/billing/providers/index.ts (Stripe and Tap errors) and the billing webhook demo note.
5. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; SSO and performance fee billing are not implemented. Decide: build, relabel as coming soon, or remove. "Upgrade or cancel anytime" on the landing depends on the subscription flow.
6. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
7. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics with their own session. Role aware policies need a production migration.
8. Deploy: Railway has not deployed main since June. Confirm hosting, live URL and auto deploy. Today's security upgrades (Next.js critical advisories) only reach users after a deploy. Supabase org restore and csb-fra untouched.
9. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1/campaigns and /api/v1/sustainability need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is now also read at build time for the CSP connect-src.
10. Multi instance: rate limits (API and AI quota) are in memory per instance. For more than one instance set up Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) and the limiter needs wiring.

## Next steps for the next run (in order)
1. Re check main CI for 14c6d33 and any deployment of main; if a live URL is known, smoke test /, /login, /dashboard, /api-docs, /api/health, /api/v1/health and read the CSP report only console output.
2. Security: input validation and authz review for the remaining actions (creative generateCreativeAction, orchestration simulateFlowAction and generateLandingAction): length limits and enums, AI budget applied.
3. Security: add npm audit --omit=dev --audit-level=high to CI (workflow change, code only).
4. Advertised features: docs/INTEGRATIONS.md and README match what is live (channel adapters are sandbox only; say so plainly).
5. Quality: show a visible error on the campaigns screen when a launch is rejected (i18n en, ar, ja).
6. Security: plan the CSP move from report only to enforcing with nonces once a live site is available to check.
