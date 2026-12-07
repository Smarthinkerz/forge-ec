# ForgeEC agent status

## Current run
- Started: 2026-12-07 12:38 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-12-07 06:39 Muscat (UTC+4)
- Finished: 2026-12-07 06:55 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 3ac170e (merge of PR #72). GitHub CI still cannot start (account billing lock); every CI step passed locally on the exact merged tree.

## Audited
- No open PRs or issues at start; main 491f8b0. npm ci, npm audit (production) 0 vulnerabilities, typecheck clean, lint 0 errors and 1 warning (billing, unchanged), tests 424/424 at start and 438/438 at end, production build green.
- GitHub Actions: still "account is locked due to a billing issue" on both PRs this run (no step ran).
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Security: after a password change or reset, all other sessions stayed signed in; no way to sign out other devices.
- Honesty: with no AI key (or when the AI spend guard forces the mock), Stores showed a made up conversion readiness score and generic findings as a real audit, and Optimize prefixed real product titles with "Best-selling", "Limited-edition" or "Editor's pick". Mock campaign drafts said the audience was "Inferred from your catalog and past buyers".

## Fixed and merged
1. PR #71 agent/20261207-revoke-other-sessions (6471d77). Security and feature: lib/settings/sessions.ts (Supabase signOut scope others). Settings password change and the reset flow now sign out every other session (the current browser stays signed in); if the revoke fails after a change the form says so. New "Sign out other devices" button in Settings (5 per 15 minutes per user). Copy en, ar, ja, no dashes; docs/SECURITY.md. 6 new tests with a fake auth client; mutation check: removing the revoke fails 2 tests.
2. PR #72 agent/20261207-honest-sample-ai (3ac170e). No fabricated data: audits carry source (ai, sample, none) and product copy a sample flag. Stores shows the score and findings only for real audits; samples and failed audits show a badge and a translated note; sample copy shows a note. Mock text claims no analysis and keeps the merchant's title. 8 new tests (no provider keys, zero outbound requests); mutation checks: restoring "Best-selling" fails, forcing source ai fails.
- Both code only, no schema, payments, env or deploy change. Merged on local verification of every CI step (npm ci, audit, typecheck, lint, test, build) because GitHub CI could not start.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build: 200 on /, /login, /forgot-password, /reset-password, /settings, /dashboard, /stores, /creative, /campaigns, /api/health. Browser check of the /stores sandbox flow: audit shows "Sample" and the note with no score; Optimize shows the sample note.

## Open pull requests
- None.

## Needs Fathi
0. GitHub Actions: CI does not run (still true 2026-12-07 06:39 run). PR checks fail with "The job was not started because your account is locked due to a billing issue" (no step ran). Fix the GitHub billing for the Smarthinkerz account. Until then this agent verifies locally with the exact CI steps (npm ci, npm audit high, typecheck, lint, test, build) before merging.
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
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (72 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https). Email confirmation and the new password reset (PR #67) both return through it. Supabase's built in email sender has a low hourly cap; set up custom SMTP in Supabase Auth before launch so reset and confirmation emails arrive.
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits (API, AI spend guard, store sync, sign in and sign up) are in memory per instance (bounded in size, PR #57; keyed on the proxy added client address, PR #60); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.
20. Hosting: rate limits and the AI spend guard now key on the x-forwarded-for entry added by your own proxy (PR #60). Vercel or a single nginx needs nothing. If the app sits behind two proxies (for example a CDN plus nginx on csb-fra), set the optional TRUSTED_PROXY_HOPS=2, otherwise all visitors would share one rate limit bucket.

## Next steps for the next run (in order)
1. Check whether GitHub Actions runs again; keep verifying every CI step locally until it does.
2. Re check deployments; if a live URL is known, smoke test /, /login, /forgot-password, /reset-password, /settings, /stores, /dashboard, /auth/callback, /api/health.
3. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
4. Copy: sandbox store sample products (lib/stores/mock.ts) still contain hyphens in customer facing text ("All-terrain", "Pour-Over", "Single-origin"); remove them and add a test.
5. Honesty: review other keyless mock paths (lib/creative/generate.ts, lib/funnel/landing.ts, lib/campaigns/builder.ts drafts in the Campaigns screen) and label sample output the same way as Stores.
6. Auth: the header Sign out uses Supabase's default global scope (signs out every device). Consider local scope now that "Sign out other devices" exists; once Supabase is restored, test reset, change password and other session revoke end to end.
7. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
8. Settings: consider an email change flow (Supabase updateUser email with confirmation).


## Previous run (2026-12-07 00:39)
- Started: 2026-12-07 00:39 Muscat (UTC+4)
- Finished: 2026-12-07 01:05 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 491f8b0 (merge of PR #70). GitHub CI could not run (account billing lock); all CI steps passed locally on merged main.

## Audited
- No open PRs or issues at start; main d3b92e0. npm ci, npm audit (production) 0 vulnerabilities, typecheck clean, lint 0 errors and 1 warning (billing, unchanged), tests 414/414 at start and 424/424 at end, production build green.
- GitHub Actions: jobs on new PRs are not started, "account is locked due to a billing issue" (Needs Fathi 0).
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Settings: signed in users had no way to change their password (only the email reset flow). Analytics: Predicted LTV used a fixed example order value even for orgs with real metrics.
- lib modules without a direct test import: only type files, i18n client, supabase clients, ai mock provider, sample products and payments (billing providers, tap; left alone).

## Fixed and merged
1. PR #69 agent/20261207-change-password (71e1117). Feature and security: Settings Password card (shown only when Supabase is configured) with current, new and confirm fields. lib/settings/password.ts checks the current password with Supabase before updateUser; 5 attempts per 15 minutes per user and 10 per client address before Supabase is called; new fixed codes currentPasswordWrong and sessionExpired; copy en, ar, ja, no dashes; docs/SECURITY.md line. 7 tests with a fake auth client; mutation check: skipping the current password check fails.
2. PR #70 agent/20261207-ltv-own-aov (491f8b0). Analytics: ltvInputs() takes average order value from the org's own revenue and conversions when the data is real; frequency, margin and retention stay example assumptions and the card label says so (en, ar, ja). Sample mode unchanged. 3 tests; mutation check passes. Main merged into the branch after #69 (no rebase), full suite rerun.
- Both code only, no schema, payments, env or deploy change. Merged on local verification of every CI step because GitHub CI could not start.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build of main 491f8b0: 200 on /, /login, /forgot-password, /reset-password, /dashboard, /analytics, /campaigns, /creative, /stores, /settings, /agents, /api-docs, /api/health, /api/v1/health.

## Open pull requests
- None.

## Needs Fathi
0. NEW, GitHub Actions: CI no longer runs. Both PR checks this run failed with "The job was not started because your account is locked due to a billing issue" (no step ran). Fix the GitHub billing for the Smarthinkerz account. Until then this agent verifies locally with the exact CI steps (npm ci, npm audit high, typecheck, lint, test, build) before merging.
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
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (70 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https). Email confirmation and the new password reset (PR #67) both return through it. Supabase's built in email sender has a low hourly cap; set up custom SMTP in Supabase Auth before launch so reset and confirmation emails arrive.
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits (API, AI spend guard, store sync, sign in and sign up) are in memory per instance (bounded in size, PR #57; keyed on the proxy added client address, PR #60); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.
20. Hosting: rate limits and the AI spend guard now key on the x-forwarded-for entry added by your own proxy (PR #60). Vercel or a single nginx needs nothing. If the app sits behind two proxies (for example a CDN plus nginx on csb-fra), set the optional TRUSTED_PROXY_HOPS=2, otherwise all visitors would share one rate limit bucket.

## Next steps for the next run (in order)
1. Check whether GitHub Actions runs again (open a PR and look at the verify check); keep verifying every CI step locally until it does.
2. Re check deployments; if a live URL is known, smoke test the pages above plus /auth/callback.
3. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
4. Auth: once Supabase is restored, check a real reset email and the Settings password change end to end.
5. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
6. Settings: consider an email change flow (Supabase updateUser email with confirmation) and a sign out of other sessions option.
7. Tests: lib/ai/providers/mock.ts and lib/creatives/sample-products.ts still have no direct tests.

(Older run logs are in the git history of this branch.)
