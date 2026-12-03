# ForgeEC agent status

## Current run
- Started: 2026-12-03 06:39 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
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

## Previous run (2026-12-02 06:38)
- Started: 2026-12-02 06:38 Muscat (UTC+4)
- Finished: 2026-12-02 06:59 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 6c6c12e (merge of PR #41), CI green

## Audited
- No open PRs at start; main bc82477 CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 224/224 at start, 245/245 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). The connected Vercel team still has no ForgeEC project (searched "forge": only channel-forge-youtube). No live URL known.
- Settings billing state loader (lib/billing/usage.ts), agents screen copy and audit write, store action error strings, README agent claims.
- Entitlements: checkAction, withinLimit, canUseAgents and aiCreditsRemaining (lib/billing/entitlements.ts) are not called anywhere, while the settings subtitle says limits are enforced. Not changed (subscriptions); see Needs Fathi 17.

## Fixed and merged
1. PR #38 agent/20261202-billing-state-errors (693081c). The settings screen read a plan field that getOrgContext never sets, so every real org was shown Free even after an upgrade; count errors were ignored (zero usage on an outage) and a thrown error swapped in the Growth plan with sample usage. Now reads organizations.plan, reads every error, and shows a translated alert (en, ar, ja) on failure. Read only, no checkout, webhook or enforcement change. 7 tests.
2. PR #39 agent/20261202-agents-honest-copy (304ddbd). Agents screen claimed "24/7 monitoring" and listed "Applied" actions; the engine runs on demand and changes nothing. Copy in en, ar, ja now describes on demand recommendations, "Approved changes", plus a note that ForgeEC does not change ad accounts yet. Landing feature 2 no longer promises an audit log; README matches. 4 tests.
3. PR #40 agent/20261202-store-errors-i18n (0dfc057). Store connect, resync and delete errors were English only. Failures now carry a stable code translated on the stores screen (en, ar, ja); English text kept; platform messages kept in parentheses. Resync now reports a database error as "could not load" instead of "Store not found". 5 tests.
4. PR #41 agent/20261202-agents-audit-log (6c6c12e). Agent audit_log insert ignored its error; now lib/agents/audit.ts reads it (audited: false, run still succeeds) and marks rows status "recommended". 5 tests.
All tests use in memory fakes; zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production builds: 200 on /, /dashboard, /stores, /settings, /agents, /api/health. Chromium: agents note shown, "Approved changes" after a run, no "Applied", 0 page errors.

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
17. NEW, plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused), so a Free org can add unlimited stores, campaigns and agent runs. Decide: enforce limits server side (subscription logic, needs your go) or change the copy.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /campaigns, /stores, /settings, /agents, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. If Fathi answers item 17, implement plan limit checks in store connect, campaign launch and agent runs (or fix the copy).
3. Quality: analytics loaders (lib/analytics-engine/source.ts) fall back to badged sample data on a database error for a real org; consider an explicit "could not load" state like stores and settings.
4. Quality: other server actions returning English only errors (campaigns, creative, settings) could use the same code plus translation pattern as lib/stores/errors.ts.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-02 00:39)
- Started: 2026-12-02 00:39 Muscat (UTC+4)
- Finished: 2026-12-02 00:56 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: bc82477 (merge of PR #37), CI green

## Audited
- No open PRs at start; main 72f4a0f CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 200/200 at start, 224/224 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). The connected Vercel team has no ForgeEC project, so no live URL is known.
- Every awaited Supabase insert, update, upsert and delete outside payments, for ignored { error } results: campaigns launch, stores connect, resync and delete, ingest (/api/track, /api/webhooks/store), agents audit log.

## Fixed and merged
1. PR #35 agent/20261202-campaign-launch-persist (d0e05e7). launchCampaignAction ignored all database errors (a launch could be badged Saved with no metrics) and upserted channels on "id" with no id, inserting a new channel row per launch. New lib/campaigns/persist.ts reuses the org's channel for the platform, reads every error, removes the campaign if its metrics insert fails. 7 tests.
2. PR #36 agent/20261202-stores-db-errors (b5f00d6). Store connect showed Saved when the products insert failed; resync deleted the catalog before inserting, so a failed insert emptied the store and still reported success; delete reported ok on a database error. New lib/stores/persist.ts: connect removes the store row if the catalog fails; resync inserts first and prunes older rows by updated_at, keeping the previous catalog on failure and showing an error; delete relies on the cascade and reports failure (translated alert). 9 tests.
3. PR #37 agent/20261202-ingest-db-errors (bc82477). /api/track and /api/webhooks/store answered 200 when the write failed (event lost, sender never retries), 404 when the store lookup failed (sender gives up), and a failed product update fell through to a duplicate insert. Now 503 with Retry-After: 30 on any database error; no duplicate insert. 8 tests.
All tests use in memory fakes; zero outbound requests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of the ingest branch with main merged: 200 on /, /login, /dashboard, /campaigns, /stores, /settings, /agents, /api-docs, /api/health, /api/v1/health; /api/track demo event 200 with the demo note.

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
10. API keys, NEW: there is no way to list or revoke API keys and the schema has no revoked_at column; a leaked key stays valid until the row is deleted by hand. Adding revoke needs a production migration (revoked_at) plus a settings screen; tell the agent to build it once migrations can be applied.
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /campaigns, /stores, /settings, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. Quality: lib/billing/usage.ts counts ignore query errors (usage shows 0 on an outage); report unavailable instead. Not payments (read only usage display), but check it does not change plan enforcement.
3. Missing tests: agents audit_log write path (runAgentAction with an admin client that errors) and getAgentSnapshots with a database error.
4. Quality: resyncStore and connectStore return English only error strings; move them to i18n keys (en, ar, ja) like stores.actionFailed.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
