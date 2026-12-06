# ForgeEC agent status

## Current run
- Started: 2026-12-06 18:39 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-12-06 12:38 Muscat (UTC+4)
- Finished: 2026-12-06 13:12 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 99b7397 (merge of PR #66), CI green

## Audited
- No open PRs, issues or comments at start; main 6eef971 CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 389/389 at start, 400/400 at end, production build green, npm audit (production) 0 vulnerabilities.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Auth: sign in and sign up returned raw Supabase error text to the form. English only on a trilingual app, and on sign up "User already registered" revealed which addresses have an account (account enumeration). Unknown server errors also showed their internal text.
- Untested lib modules (by import from tests) before this run: agents/snapshots, ai/providers/mock (used indirectly), billing/providers/index and billing/tap (payments, left alone), channels/real, creative/providers/image, messaging/mock and real, stores/fields, supabase/admin, client, config, server, sample-products, type only files. Checked that a set image key or full channel credentials cannot break the app: the creative studio falls back to the SVG banner; channel stubs reject loudly.

## Fixed and merged
1. PR #65 agent/20261206-auth-error-codes (b87bcf5). Security and i18n: lib/auth-errors.ts maps Supabase auth error codes (and older message only errors, and HTTP 429) to fixed codes; the login form shows auth.err.<code> in en, ar, ja. An existing account on sign up maps to a generic message (no enumeration). 9 new keys per locale, docs/SECURITY.md line. 7 new tests; mutation check: returning error.message again fails.
2. PR #66 agent/20261206-provider-stub-tests (99b7397). 4 tests: image provider selection, studio SVG fallback with an image key set and zero outbound requests, live channel adapters need every credential and reject instead of faking a launch, store connect secrets masked. Mutation check: removing the SVG fallback fails. Tests only.
- Both code only, no schema, payments, env or deploy change; CI green on both PRs and on main after each merge.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of main with #65: 200 on /, /login, /login?plan=growth, /dashboard, /stores, /api-docs, /api/health, /api/v1/health, /api/v1/openapi.json.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing").
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (66 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits (API, AI spend guard, store sync, sign in and sign up) are in memory per instance (bounded in size, PR #57; keyed on the proxy added client address, PR #60); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.
20. Hosting: rate limits and the AI spend guard now key on the x-forwarded-for entry added by your own proxy (PR #60). Vercel or a single nginx needs nothing. If the app sits behind two proxies (for example a CDN plus nginx on csb-fra), set the optional TRUSTED_PROXY_HOPS=2, otherwise all visitors would share one rate limit bucket.


## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
3. Tests: lib/agents/snapshots.ts (ROAS math and failed path) and lib/messaging (mock and real stub selection) still have no direct tests.
4. Analytics: for orgs with real metrics, consider deriving average order value from their own revenue and conversions for the LTV card, keeping the other inputs labeled as assumptions.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
6. Auth: add a password reset flow (no forgot password link exists on the login form); check Supabase reset email works once the org is restored.


## Previous run (2026-12-06 06:39)
- Started: 2026-12-06 06:39 Muscat (UTC+4)
- Finished: 2026-12-06 06:58 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 6eef971 (merge of PR #64), CI green

## Audited
- No open PRs or issues at start; main ad20954 CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 372/372 at start, 389/389 at end, production build green, npm audit (production) 0 vulnerabilities.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Server actions outside payments for missing rate limits: live store connect and resync (outbound catalog fetch to a caller supplied store) had no cap; sign in and sign up call Supabase Auth from our server, so Supabase per address limits only see the server address (unlimited password guessing per client, shared lockout risk). Creative save, campaign and settings actions are authorized writes without outbound calls; AI actions already have the spend guard.
- lib/demo-analytics.ts and lib/utils/cn.ts had no tests.

## Fixed and merged
1. PR #62 agent/20261206-store-sync-ratelimit (603f305). Security: lib/stores/limits.ts caps live store connects and resyncs at 30 per organization per hour (10 per client address on an open demo without a database), checked before any store request. New rateLimited store error code in en, ar, ja. Sandbox not counted. 6 tests (DNS and fetch stubbed); mutation check fails without the guard.
2. PR #63 agent/20261206-auth-action-ratelimit (b852454). Security: lib/security/auth-limits.ts limits sign in to 10 per 15 minutes per client address and per account (email kept only as a hash) and sign up to 5 per hour per address, before Supabase is called. Translated message on the login form. 7 tests, fetch stubbed; mutation check fails without the guard. (Merged main into the branch to resolve a docs/SECURITY.md conflict, no rebase.)
3. PR #64 agent/20261206-demo-analytics-tests (6eef971). 4 tests for the seeded demo analytics samples and the cn helper. Tests only.
- All code only, no schema, payments, env or deploy change; CI green on each PR and on main after each merge.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of merged main: 200 on /, /login, /dashboard, /stores, /api-docs, /api/health, /api/v1/health, /api/v1/openapi.json.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing").
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (64 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits (API, AI spend guard, store sync, sign in and sign up) are in memory per instance (bounded in size, PR #57; keyed on the proxy added client address, PR #60); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.
20. Hosting: rate limits and the AI spend guard now key on the x-forwarded-for entry added by your own proxy (PR #60). Vercel or a single nginx needs nothing. If the app sits behind two proxies (for example a CDN plus nginx on csb-fra), set the optional TRUSTED_PROXY_HOPS=2, otherwise all visitors would share one rate limit bucket.


## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
3. Analytics: for orgs with real metrics, consider deriving average order value from their own revenue and conversions for the LTV card, keeping the other inputs labeled as assumptions.
4. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
5. Auth: sign in and sign up show raw Supabase error text in English; map common Supabase auth errors to translated codes (en, ar, ja) like the store and settings errors.
6. Tests: check the remaining lib modules for coverage gaps (list any untested module in this file).


## Previous run (2026-12-06 00:38)
- Started: 2026-12-06 00:38 Muscat (UTC+4)
- Finished: 2026-12-06 00:50 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: ad20954 (merge of PR #61), CI green

## Audited
- No open PRs, issues or comments from Fathi at start; main 5e31fbc CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 361/361 at start, 372/372 at end, production build green, npm audit (production) 0 vulnerabilities.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- lib/api/respond.ts clientKey and lib/ai/budget.ts keyed limits on the leftmost x-forwarded-for entry, which the client controls behind any appending proxy: rotating it escaped the API rate limit and the hourly AI spend guard. Security issue.
- /api/v1/openapi.json and /api-docs: list only /health, /campaigns, /sustainability; nothing internal exposed. No test kept spec and routes in step.

## Fixed and merged
1. PR #60 agent/20261206-client-ip-trust (2e6513b). Security: new lib/security/client-ip.ts takes the entry added by our own proxy, counted from the right (optional TRUSTED_PROXY_HOPS, default 1, cap 10), falls back to x-real-ip, rejects malformed or oversized values. Used by the API gate and the AI spend guard. Same result on Vercel (single entry). Docs and .env.example (name only) updated. 7 new tests incl. a route level check that a rotating forged entry still gets 429; mutation check: old logic fails 2.
2. PR #61 agent/20261206-openapi-matches-routes (ad20954). 4 tests: every documented path and method exists, every public v1 route is documented, no internal route or secret name in the spec. Mutation check: an undocumented v1 route fails the suite.
- Both code only, no schema, payments or required env change; CI green on both PRs and on main after merge.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of merged main: 200 on /, /login, /dashboard, /api-docs, /api/health, /api/v1/health, /api/v1/openapi.json.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing").
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (61 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance (bounded in size, PR #57; keyed on the proxy added client address, PR #60); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.
20. Hosting: rate limits and the AI spend guard now key on the x-forwarded-for entry added by your own proxy (PR #60). Vercel or a single nginx needs nothing. If the app sits behind two proxies (for example a CDN plus nginx on csb-fra), set the optional TRUSTED_PROXY_HOPS=2, otherwise all visitors would share one rate limit bucket.


## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
3. Tests: cover lib/demo-analytics.ts and lib/utils/cn.ts (still untested).
4. Analytics: for orgs with real metrics, consider deriving average order value from their own revenue and conversions for the LTV card, keeping the other inputs labeled as assumptions.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
6. Security: review server actions outside payments for missing rate limits (AI actions have the spend guard; check store sync and creative save).


## Previous run (2026-12-05 06:38)
- Started: 2026-12-05 06:38 Muscat (UTC+4)
- Finished: 2026-12-05 06:50 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 5e31fbc (merge of PR #59), CI green

## Audited
- No open PRs or issues at start; main f74623a CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 355/355 at start, 361/361 at end, production build green, npm audit (production) 0 vulnerabilities.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- API route auth map: /api/v1 campaigns and sustainability require a key once the database is configured; /api/track and /api/webhooks/store resolve the org from the key; payment routes unchanged (Needs Fathi).
- /api/health (public) listed every integration: AI provider name, billing provider, missing billing webhook secret, in memory rate limiter, process uptime. Information disclosure.
- lib/supabase/middleware.ts (runs on every request) had no tests. App pages are protected by the redirect in app/(app)/layout.tsx.

## Fixed and merged
1. PR #58 agent/20261205-health-minimal (b960e3a). Security: /api/health now returns status, time, mode and coreReady only, with Cache-Control no-store. Full component list stays in npm run preflight. DEPLOYMENT.md updated. 1 new test plus updated test.
2. PR #59 agent/20261205-middleware-tests (5e31fbc). 5 tests for the session middleware (demo pass through, signed out, valid session verified with the auth server, expired session refreshed and cookie written and forwarded, auth traffic only to the configured host). Supabase auth endpoints stubbed, zero outbound requests. Mutation check: removing the response cookie write fails the refresh test.
- Both code only, no schema, payments or env change; CI green on both PRs and on main after merge.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of merged main: 200 on /, /dashboard, /login, /api/v1/health; /api/health returns {status, time, mode, coreReady} only.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing").
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (59 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance (now bounded in size, PR #57); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
3. Security: review clientKey in lib/api/respond.ts (leftmost x-forwarded-for entry); decide per host once hosting is confirmed (Vercel overwrites the header, a self hosted proxy may not).
4. Security: check /api/v1/openapi.json and /api-docs expose nothing beyond the documented public API.
5. Analytics: for orgs with real metrics, consider deriving average order value from their own revenue and conversions for the LTV card, keeping the other inputs labeled as assumptions.
6. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.


## Previous run (2026-12-05 00:39)
- Started: 2026-12-05 00:39 Muscat (UTC+4)
- Finished: 2026-12-05 00:54 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: f74623a (merge of PR #57), CI green

## Audited
- No open PRs, issues or comments from Fathi at start; main 8a0ba11 CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 339/339 at start, 355/355 at end, production build green, npm audit (production) 0 vulnerabilities.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- lib/ai/providers/cloud.ts: no request timeout, Gemini key sent in the URL query string, unbounded provider error text, crash on unexpected response shapes.
- lib/api/respond.ts: gate is already covered through the /api/v1 and ingest route tests (429 and 401 paths).
- lib/security/ratelimit.ts: buckets were never removed; keys come from x-forwarded-for, so rotating that header grew memory without limit.

## Fixed and merged
1. PR #56 agent/20261205-ai-provider-hardening (b1a467b). OpenAI, Anthropic and Gemini calls now share one helper with a timeout (AI_TIMEOUT_MS, optional, default 60s, cap 300s). Gemini key moved to the x-goog-api-key header. Errors carry status plus at most 200 chars; timeouts, network failures and bad JSON get short fixed messages. 11 new tests (first for this module), fetch mocked.
2. PR #57 agent/20261205-ratelimit-bounded (f74623a). Security: rate limiter capped at 10,000 keys per namespace (api, ai), expired buckets swept first, then least recently used dropped to 90%. An api flood cannot evict the hourly AI spend guard buckets. 5 new tests.
- Both code only, no schema, payments or required env change; CI green on PR and on main after merge.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local: full test suite, typecheck and production build green on each branch; GitHub CI green on both PRs and on main.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing").
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (57 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance (now bounded in size, PR #57); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
3. Tests: cover lib/supabase/middleware.ts (session refresh, redirect of signed out users from app routes) and lib/demo-analytics.ts.
4. Security: review clientKey in lib/api/respond.ts (uses the leftmost x-forwarded-for entry); decide per host which entry is trustworthy once hosting is confirmed.
5. Analytics: for orgs with real metrics, consider deriving average order value from their own revenue and conversions for the LTV card, keeping the other inputs labeled as assumptions.
6. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.


## Previous run (2026-12-04 18:39)
- Started: 2026-12-04 18:39 Muscat (UTC+4)
- Finished: 2026-12-04 18:58 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 8a0ba11 (merge of PR #55), CI green

## Audited
- No open PRs, issues or comments from Fathi at start; main 3b4d0e3 CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 333/333 at start, 339/339 at end, production build green, npm audit (production) 0 vulnerabilities.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Copy outside payments (landing, agents, analytics, auth) in en: no dash characters left outside code comments and the payments area. Analytics claims (attribution, ROAS forecast, LTV, CAC) are backed by code; LTV is computed from fixed example inputs but already labeled "Example assumptions, not your store data" in en, ar, ja.
- Modules with no tests: lib/stores/crypto.ts (now covered), lib/ai/providers/cloud.ts, lib/api/respond.ts, lib/supabase/middleware.ts, lib/demo-analytics.ts, lib/utils/cn.ts.

## Fixed and merged
1. PR #55 agent/20261204-credential-crypto-hardening (8a0ba11). Security: store credentials are encrypted with AES-256-GCM, but decryption did not pin the auth tag length, so Node accepted truncated tags down to 4 bytes (verified on main), weakening tamper detection. Tags are now fixed at 16 bytes on encrypt and decrypt, and decrypt rejects a wrong version, wrong IV size or malformed blob. Existing stored credentials still decrypt. No schema or env change. 6 new tests (first for this module), zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local: full test suite, typecheck and production build green on the branch; GitHub CI green on the PR and on main after merge.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing").
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (55 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
3. Tests: cover lib/ai/providers/cloud.ts (mock fetch: timeouts, non 200, malformed JSON, no key falls back) and lib/api/respond.ts.
4. Analytics: for orgs with real metrics, consider deriving average order value from their own revenue and conversions for the LTV card, keeping the other inputs labeled as assumptions.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.


## Previous run (2026-12-04 12:38)
- Started: 2026-12-04 12:38 Muscat (UTC+4)
- Finished: 2026-12-04 12:47 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 3b4d0e3 (merge of PR #54), CI green

## Audited
- No open PRs, issues or comments from Fathi at start; main e5eab13 CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 332/332 at start, 333/333 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Sample brand consistency between settings and the creative studio.

## Fixed and merged
1. PR #54 agent/20261204-demo-brand-align (3b4d0e3). In demo mode the settings white label form showed "Acme Growth" while the creative studio used "Acme". Settings now takes the sample name and accent from DEFAULT_BRAND (one source) and shows a "Sample brand" note in en, ar, ja. No schema change. 1 new test, zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build: 200 on /, /settings, /creative, /dashboard, /api/health. Chromium on /settings (demo): brand name "Acme", sample note shown, 0 page errors.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing").
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (54 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
3. Quality: audit customer facing copy outside the payments area for dash characters and unverifiable claims (landing, agents, analytics) in en, ar, ja.
4. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

