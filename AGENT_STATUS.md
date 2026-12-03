# ForgeEC agent status

## Current run
- Started: 2026-12-03 12:39 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-12-03 06:39 Muscat (UTC+4)
- Finished: 2026-12-03 06:55 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: b310fe4 (merge of PR #46), CI green

## Audited
- No open PRs at start; main 5eefa7b CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 267/267 at start, 280/280 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Dashboard page and its data; sustainability scoring and its API; campaign and creative action error paths (clients already catch and show translated messages, no change needed); /api/v1/campaigns (already returns org data or 503, never sample, for a keyed org).

## Fixed and merged
1. PR #45 agent/20261203-dashboard-real-data (c087053). The dashboard always showed the demo dataset with hardcoded change figures (+12.4%, -3.1%, +18.9%, +9.7%) and demo campaigns, even for a signed in org, unlabeled. New lib/dashboard/source.ts reads metrics_daily for the org (last 30 days vs the 30 before): totals, computed deltas (hidden when there is no previous data), daily series, top 5 campaigns, main channel. No org or no metrics: "sample data" badge and sample subtitle, sample deltas computed from its own data. Database error: translated error, never sample numbers. Copy in en, ar, ja. 9 tests.
2. PR #46 agent/20261203-sustainability-i18n (b310fe4). The sustainability tip was English only in Arabic and Japanese; one tip told users to "Enable carbon-aware scheduling", a setting that does not exist; an org with no impressions got grade A. Tips now have stable ids translated in en, ar, ja (API keeps English suggestions and adds tips), the scheduling tip is plain advice, and no impressions shows a no data note. 4 tests.
All tests use in memory fakes; zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production builds: 200 on /, /dashboard, /analytics, /api/health; dashboard shows the sample badge and "vs previous 30 days" in demo mode; Japanese tip renders; /api/v1/sustainability returns suggestions and tips.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists.
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration.
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (46 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label), implement it.
3. Quality: the campaigns screen list (app/(app)/campaigns/page.tsx) and stores pages: check every loader for the same silent sample fallback the dashboard had, and label sample data.
4. Quality: remaining English only strings rendered in ar and ja (search components and app for hardcoded English text outside lib/i18n).
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-02 12:39)
- Started: 2026-12-02 12:39 Muscat (UTC+4)
- Finished: 2026-12-02 12:59 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 5eefa7b (merge of PR #44), CI green

## Audited
- No open PRs at start; main 6c6c12e CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 245/245 at start, 267/267 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Analytics loaders (lib/analytics-engine/source.ts) and the agents that reuse them; analytics page labeling; settings actions error strings; settings branding form.

## Fixed and merged
1. PR #42 agent/20261202-analytics-honest-sources (673425a). On a database error a signed in org silently saw the sample dataset (touchpoints ignored its error) and agents recommended changes from those sample numbers; a header said "live data" while some panels were samples; LTV used fixed example inputs unlabeled. Now: failed queries return an empty failed result, the page shows a translated error (en, ar, ja), header shows live, partly sample or sample, each panel has its own sample badge, LTV figures are labeled example assumptions, and an agent run fails with the existing translated alert. 11 tests.
2. PR #43 agent/20261202-settings-errors-i18n (aa55f26). API key and branding errors were English only; actions now also return a code translated on the settings screen (en, ar, ja). 5 tests plus updated assertions. Checkout untouched.
3. PR #44 agent/20261202-branding-load (5eefa7b). The white label form always started at "Acme Growth", so a reload hid the saved branding and the next save overwrote it. Settings now loads organizations.brand_name and brand_accent (error read, invalid accents ignored, org name fallback) with a translated alert on failure. 6 tests.
All tests use in memory fakes; zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production builds: 200 on /, /dashboard, /analytics, /agents, /settings, /api/health. Chromium on /analytics (demo): sample badge, LTV labeled example assumptions, 0 page errors.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists.
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration.
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused), so a Free org can add unlimited stores, campaigns and agent runs. Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. NEW, white label: branding (name, accent) now saves and reloads in Settings, but it is not applied anywhere else in the app (sidebar, emails, reports). The Enterprise plan lists "White-label / agency" (lib/billing/plans.ts). Decide whether to apply it in the app shell next or soften the plan copy.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /analytics, /campaigns, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17 (plan limits) or 18 (white label), implement it.
3. Quality: dashboard loaders (app/(app)/dashboard) for the same silent sample fallback on a database error for a real org; apply the failed pattern from lib/analytics-engine/source.ts.
4. Quality: campaigns and creative actions throw English validation errors; check the screens show translated messages for every failure path.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
