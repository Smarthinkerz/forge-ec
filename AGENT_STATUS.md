# ForgeEC agent status

## Current run
- Started: 2026-12-02 12:39 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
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

## Previous run (2026-12-01 18:39)
- Started: 2026-12-01 18:39 Muscat (UTC+4)
- Finished: 2026-12-01 19:05 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 72f4a0f (merge of PR #34), CI green

## Audited
- No open PRs at start; main 0dde9bf CI green. npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests 193/193 at start, 200/200 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Server actions for campaigns, agents and settings (ids, input checks, database error handling). Campaigns and agents take no id arguments; inputs are already validated.
- /api/v1 routes: campaigns GET (error handling, limit 100 rows already), sustainability POST (input bounds).

## Fixed and merged
1. PR #33 agent/20261201-settings-db-errors (4188486). generateKeyAction ignored the Supabase insert error (supabase-js returns errors, it does not throw), so on a configured deployment a member was shown a key marked Saved that could never authenticate. saveBrandingAction ignored the update error. Both now report a clear error; an unsaved key is never shown. 3 tests, zero outbound requests.
2. PR #34 agent/20261201-api-v1-campaigns-errors (72f4a0f). Security and data integrity: on a database error /api/v1/campaigns served the demo campaign list without the demo note to an authenticated org, as if it were real data. Now its own rows or 503 with Retry-After. Sustainability endpoint bounds channel (1 to 40 characters) and counts (finite, at most 1e12). OpenAPI updated. 4 tests with an in process database fake.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of 72f4a0f: 200 on /, /login, /dashboard, /settings, /stores, /api-docs, /api/health, /api/v1/health, /api/v1/campaigns (demo); oversized sustainability body returns 422.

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
11. Deploy: nothing has deployed main since June (f93561b). Confirm hosting, live URL and auto deploy; every fix since June only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
13. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /stores, /settings, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. Quality: launchCampaignAction ignores the channels upsert and metrics insert errors (persisted can be true while metrics were not saved) and upserts channels on "id" with no id, creating a new channel row per launch; look up the org's channel for the platform first.
3. Quality: same supabase error pattern elsewhere (grep for awaited .insert/.update/.upsert whose { error } is not read), outside payments.
4. Missing tests: agents audit_log write path and getAgentSnapshots with a database error.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-01 12:39)
- Started: 2026-12-01 12:39 Muscat (UTC+4)
- Finished: 2026-12-01 12:50 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 0dde9bf (merge of PR #32), CI green

## Audited
- PRs #29 and #30 from the previous run: still open, CI green, code only. Merged this run (merge was permitted).
- npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests (182/182 after merging #29 and #30; 193/193 at end), production build (green). Main CI green on 069f106 and 0dde9bf.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Store server actions (connectStore, resyncStore, deleteStore, listSavedStores) for input validation and error handling. Existing coverage: authorization tests in store-actions-authz.test.ts, SSRF guard tests in netguard.test.ts.

## Fixed and merged
1. PR #29 agent/20261201-api-body-limits (0eb956a). From the previous run: 64 KB JSON body cap (413) on /api/track, /api/webhooks/store, /api/v1/sustainability.
2. PR #30 agent/20261201-stores-agents-settings-errors (069f106). From the previous run: translated alerts for store, agent and settings action failures.
3. PR #31 agent/20261201-store-action-inputs (b7289c2). Security: store actions took platform, credentials and store id unchecked; an unknown platform such as "constructor" crashed the adapter lookup, credentials of any type or size reached the live adapters, any value went into store id filters. Now platform enum, only that platform's credential fields (strings up to 512 characters), mode defaults to sandbox, store ids must be UUIDs. 8 tests, zero outbound requests.
4. PR #32 agent/20261201-stores-list-error (0dde9bf). listSavedStores turned database errors into an empty list and the screen swallowed rejections, so an outage looked like no stores. Now throws on a database error (signed out and demo still get an empty list) and /stores shows a translated alert (en, ar, ja). 3 tests.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build (branch of #32): Chromium /stores 200, sample Shopify connect syncs products, 0 page errors. Merged main builds and passes 193/193.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts from PR #29 can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists.
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics. Role aware policies need a production migration.
10. Deploy: nothing has deployed main since June (f93561b). Confirm hosting, live URL and auto deploy; every fix since June only reaches users after a deploy. Supabase org restore and csb-fra untouched.
11. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
12. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
13. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
14. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first.
15. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.

## Next steps for the next run (in order)
1. Re check main CI and deployments; if a live URL is known, smoke test /, /login, /dashboard, /stores, /auth/callback, /api-docs, /api/health, /api/v1/health.
2. Security: audit the remaining server actions (campaigns launch and pause, settings key revoke, agents) for id arguments that are not checked as UUIDs, like the store fix in PR #31.
3. Security: review /api/v1 GET routes for query parameter validation and response size limits (pagination caps).
4. Quality: other client screens that load data on mount with silent catches (grep for catch(() => {}) and empty catch blocks outside lib/api/body.ts).
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-01 06:39)
- Started: 2026-12-01 06:39 Muscat (UTC+4)
- Finished: 2026-12-01 06:49 Muscat (UTC+4)
- State: FINISHED
- Main after this run: 069f106 (PRs #29 and #30 merged by Smarthinkerz at 12:39 Muscat), CI green

## Audited
- npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests (168/168 on main), production build (green) on both new branches.
- Main CI on df7516d: green. No open PRs at start. Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Public API routes for request body handling: /api/track, /api/webhooks/store and /api/v1/sustainability read bodies of any size with req.json().
- Client calls to server actions: stores (connect, resync, delete), agents (run), settings (API key, branding).
- English auth, login, common and empty state strings: no dashes found.

## Fixed and merged
The agent's merge call was refused by the session's permission check; Smarthinkerz merged both PRs at 12:39 Muscat. Main CI on 069f106: green.
1. PR #29 agent/20261201-api-body-limits (0eb956a). Security: new lib/api/body.ts readJsonBody caps JSON bodies at 64 KB (413) by Content-Length and by counted streamed bytes, before parsing. Wired into /api/track, /api/webhooks/store, /api/v1/sustainability. OpenAPI documents 400 and 413. Payment webhooks untouched. 11 tests. Local production build: oversized body 413 on all three routes, normal track event 200.
2. PR #30 agent/20261201-stores-agents-settings-errors (069f106). Store connect, agent run, API key generation and branding save crashed to the error boundary on rejection; store resync and delete ignored failures. All now show translated alerts (en, ar, ja, no dashes); resync and delete clear the busy state in finally. 3 tests. Chromium on a production build: /stores, /agents, /settings 200, agent run renders, branding save shows sandbox status, 0 page errors.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production builds of both branches: 200 on /, /login, /dashboard, /stores, /agents, /settings, /api-docs, /api/health, /api/v1/health.

## Open pull requests
- None.

## Needs Fathi
0. The agent's merge call was denied by the session permission check this run; you merged #29 and #30 by hand. If the agent should keep merging under the standing go, check that merging is allowed for these runs.
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (left alone because it is payments; the readJsonBody pattern in PR #29 can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists.
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics. Role aware policies need a production migration.
10. Deploy: nothing has deployed main since June (f93561b). Confirm hosting, live URL and auto deploy. Supabase org restore and csb-fra untouched.
11. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https).
12. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
13. Multi instance: rate limits are in memory per instance; Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
14. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first.
15. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.

## Next steps for the next run (in order)
1. Main is 069f106 with CI green; confirm nothing regressed.
2. Re check deployments; if a live URL is known, smoke test /, /login, /dashboard, /auth/callback, /api-docs, /api/health, /api/v1/health.
3. Missing tests: stores actions (connectStore SSRF guard via netguard, resync, delete authorization) if not fully covered.
4. Quality: listSavedStores failures are swallowed silently on /stores (catch(() => {})); consider a translated notice.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-01 00:39)
- Started: 2026-12-01 00:39 Muscat (UTC+4)
- Finished: 2026-12-01 01:03 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: df7516d (merge of PR #28), CI green

## Audited
- npm ci, typecheck (clean), lint (0 errors, 1 warning in billing, unchanged), tests (148/148 at start, 168/168 at end), production build (green), npm audit --omit=dev (0 vulnerabilities).
- Main CI on 4e650ca and on every merge this run: green. No open PRs at start.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Landing page, page metadata and i18n copy against docs/INTEGRATIONS.md.
- Auth flow: sign in, sign up, session middleware, app layout.
- All server actions for input limits; AI action call sites for error handling.
- /api/track and /api/webhooks/store route layer.

## Fixed and merged
1. PR #23 agent/20261201-landing-copy-honest (74ce7d9). Landing privacy card claimed GDPR/CCPA awareness and RBAC throughout; there is no consent or data deletion flow and database policies are not role aware. Removed in en, ar, ja; card now lists what exists. English landing strings and the meta description no longer use dashes; the description no longer advertises multi channel ads (sandbox only). 2 tests.
2. PR #24 agent/20261201-auth-session-flow (a7451fa). There was no sign out anywhere and nothing completed email confirmation (the Supabase code was never exchanged). Added /auth/callback (fails closed to a translated notice), home page forwards ?code to it, signOut action and header button (en, ar, ja), and app pages redirect signed out visitors to /login when Supabase is configured (demo mode unchanged). Post auth redirects come from a fixed allowlist; sign up clips email, name and org lengths. 6 tests.
3. PR #25 agent/20261201-creative-orch-errors (c108887). Rejected creative, flow simulation and landing actions crashed the screen to the error boundary; now a translated alert. 2 tests. Chromium checked on a production build.
4. PR #26 agent/20261201-ingest-route-tests (0d9ecff). Route tests for /api/track and /api/webhooks/store: bad JSON 400, non object bodies rejected, rate limit 429 per client, demo mode. 6 tests, tests only.
5. PR #27 agent/20261201-ai-action-input-limits (412e035). Security: draftCampaignAction put an unchecked channel string of any length into the AI prompt; optimizeProduct passed unchecked price, currency and extra fields. Now enums, clipped text, bounded price, 3 letter currency, only prompt fields forwarded. 3 tests with the in process mock provider.
6. PR #28 agent/20261201-draft-optimize-errors (df7516d). Campaign draft and product optimize buttons now show the translated alert instead of crashing on rejection. 1 test.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of df7516d: 200 on /, /login, /dashboard, /campaigns, /creative, /orchestration, /stores, /analytics, /api-docs, /api/health, /api/v1/health; /auth/callback without a code redirects to /login?confirm=failed. Chromium: creative, flow simulation, landing generation and campaign draft run with no page errors.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production. Building them needs your go, keys and test accounts.
2. Payments copy, NEW detail: landing still says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja, while checkout does not exist. Decide the wording; not changed because it is payments copy.
3. Payments, free plan upgrade: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag (for example BILLING_SIMULATE=1), never in production. Note: signups with plan starter or growth are routed to /api/checkout after sign in and now also after email confirmation (same behavior as before). Not changed.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and the org id in session metadata. Not changed.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC. Use processed_webhook_events like the Tap webhook. Not changed.
6. Payments copy: dashes remain in app/checkout/success/page.tsx, lib/billing/providers/index.ts errors and the billing webhook demo note.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Free lists "Sandbox campaigns" (accurate). Decide: build, relabel as coming soon, or remove.
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics with their own session. Role aware policies need a production migration.
10. Deploy: nothing has deployed main since June (Railway, f93561b). Confirm hosting, live URL and auto deploy. All fixes since then only reach users after a deploy. Supabase org restore and csb-fra untouched.
11. Supabase auth settings, NEW (when the org is restored): add <app url>/auth/callback to the allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https) so confirmation emails return straight to the callback. Without it the home page forwards the code, which also works if the Site URL is the app root.
12. Production env and integrations: /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
13. Multi instance: rate limits (API and AI quota) are in memory per instance. For more than one instance set up Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) and the limiter needs wiring.
14. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only. Going live needs developer accounts and app review (Meta, Google); tell the agent which channel to build first.
15. Product note: with Supabase configured, the landing "View demo" button now leads to sign in (app pages require an account). If a public demo is wanted in production, decide whether to keep a demo route open.

## Next steps for the next run (in order)
1. Re check main CI for df7516d and any deployment; if a live URL is known, smoke test /, /login, /dashboard, /auth/callback, /api-docs, /api/health, /api/v1/health and read CSP report only console output.
2. Quality: remaining client calls to server actions without error handling (stores connect, resync, delete; agents run; settings key and branding); add translated alerts where a rejection would crash the screen.
3. Security: request body size limits for /api/track, /api/webhooks/store and /api/v1 POST routes (reject large bodies before req.json()).
4. Copy: audit the login, auth and in app empty states for dashes and claims in English (outside payments).
5. Missing tests: stores actions (connectStore SSRF guard via netguard, resync, delete authorization) if not fully covered.
6. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

