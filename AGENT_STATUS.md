# ForgeEC agent status

## Current run
- Started: 2026-12-04 00:39 Muscat (UTC+4)
- State: RUNNING

## Last run
- Started: 2026-12-03 18:39 Muscat (UTC+4)
- Finished: 2026-12-03 19:06 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 75772d6 (merge of PR #50), CI green

## Audited
- No open PRs and no comments from Fathi at start; main 514e30b CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 292/292 at start, 311/311 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Creative studio (nothing saved), smart budget allocator on /campaigns, sandbox launch ids, every translation in en, ar, ja for dash characters.

## Fixed and merged
1. PR #48 agent/20261203-creatives-saved (48af81e). The creative studio now saves a generated creative as a draft (headline, text, format, hosted https image URL when an image provider made one) for a signed in member with creative.edit, and lists the org's 20 newest creatives that are not archived. Viewers, analysts and signed out visitors are refused before any query; database errors are shown, never an empty list; demo mode shows no save button. SVG sandbox previews are not stored and the screen says so. Copy in en, ar, ja. No schema change. 10 tests.
2. PR #49 agent/20261203-allocator-active (bc05e64). The budget split included paused, draft and ended campaigns and added budgets in different currencies, shown in USD. It now covers only active campaigns in the currency most of them use, formats amounts in that currency and says how many were left out. Also fixed: two unsaved sandbox launches of the same draft shared an id, so Pause changed both. 8 tests.
3. PR #50 agent/20261203-copy-no-hyphens (75772d6). Twelve in app strings still used hyphens (Re-sync, Multi-touch, on-brand, White-label, Full-funnel and others); reworded. New test fails if any translation in any locale has a dash character, hyphens included.
All tests use in memory fakes or pure functions; zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production builds: 200 on /, /creative, /campaigns, /dashboard, /api/health. Chromium on /creative (demo): generate works, no save UI, 0 page errors. Chromium on /campaigns (demo): two launches of the same draft, pause one, only that one pauses and the split lists only the active one; 0 page errors.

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
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (50 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label), implement it.
3. Feature: the creative studio picks from three hardcoded sample products (components/creative/CreativeClient.tsx PRODUCTS) even for an org with synced products. Load the org's products (products table, org scoped, newest 50) and fall back to the labeled samples only in demo mode or with no products.
4. Feature: saved creatives can only be listed; add archive (creative.edit, org scoped, status archived) so the list stays useful.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-03 12:39)
- Started: 2026-12-03 12:39 Muscat (UTC+4)
- Finished: 2026-12-03 12:51 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 514e30b (merge of PR #47), CI green

## Audited
- No open PRs and no replies from Fathi at start; main b310fe4 CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 280/280 at start, 292/292 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Campaigns screen and actions, stores loader (already loads saved stores), creative and orchestration screens (tools only, nothing saved, no sample data shown as real), hardcoded English strings in components and app (only the checkout pages remain, payments area).

## Fixed and merged
1. PR #47 agent/20261203-campaigns-saved-list (514e30b). The campaigns screen kept launches in browser state only: after a reload the list was empty even though the launch was saved, and Pause only changed the badge on screen. The page now loads the org's newest 50 campaigns with their recorded metrics (zeros when none), shows a translated error on a database failure (en, ar, ja), and pause or resume updates the campaign row (campaign.edit, org scoped, only between active and paused). Draft and ended campaigns show their status with no pause button. Demo mode and unsaved sandbox launches keep the local toggle. No schema change. 11 new tests, 1 updated, zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build: 200 on /, /campaigns, /dashboard, /api/health. Chromium on /campaigns (demo): draft, launch, pause, resume; 0 page errors.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are also English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists.
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new pause action checks campaign.edit, but RLS alone would still let a viewer update a campaign row directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (47 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label), implement it.
3. Feature: the creative studio does not save generated creatives (the creatives table exists). Save them for a signed in member (creative.edit or similar permission) and list them, same pattern as lib/campaigns/list.ts.
4. Quality: the smart budget allocator on /campaigns now includes saved paused campaigns; consider excluding paused and ended ones from the split.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
