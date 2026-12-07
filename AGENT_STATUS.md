# ForgeEC agent status

## Last run
- Started: 2026-12-07 12:38 Muscat (UTC+4)
- Finished: 2026-12-07 12:56 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: aac7397 (merge of PR #75). GitHub CI still cannot start (account billing lock); every CI step passed locally on each branch before merge.

## Audited
- No open PRs or issues at start; main 3ac170e. npm ci, npm audit (production) 0 vulnerabilities, typecheck clean, lint 0 errors and 1 warning (billing, unchanged), tests 438/438 at start and 447/447 at end, production build green.
- GitHub Actions: still "account is locked due to a billing issue" on all three PRs (no step ran).
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Copy: dashes in the sandbox store catalog, the landing panel sample products and the funnel flow template names and steps ("Post-purchase", "Win-back", "cross-sell").
- Honesty: with no AI key the campaign builder returned a random name and budget plus an English only placeholder audience, and the landing panel crowned a "Winner" with a score between two identical placeholder variants.
- Auth: the header Sign out used Supabase's global scope and signed the user out on every device.

## Fixed and merged
1. PR #73 agent/20261207-sandbox-catalog-copy (3b9f455). Sandbox catalog and flow template copy reworded without dashes (also dropped the unverified "Keeps cold 24h / hot 12h" line). 2 tests; mutation checked.
2. PR #74 agent/20261207-sample-drafts-landing (a59cff7). Campaign drafts and landing results carry a sample flag; Campaigns shows a Sample badge and a note that the name and budget are placeholders (audience hidden); Orchestration landing shows Sample, no score and no winner. en, ar, ja copy, no dashes. Launch validator strips the flag. 6 tests, no outbound requests; mutation checks pass.
3. PR #75 agent/20261207-sign-out-this-device (aac7397). Header Sign out now ends this browser's session only (scope local) and never throws, so the redirect to sign in always happens. docs/SECURITY.md updated. 1 new test, 1 updated; mutation check fails 2 tests.
- All code only, no schema, payments, env or deploy change.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build (next start): 200 on /, /campaigns, /orchestration, /stores, /api/health. Browser check: keyless campaign draft shows the sample note and no audience; landing variants show Sample and no winner.

## Open pull requests
- None.

## Needs Fathi
0. GitHub Actions: CI does not run (still true 2026-12-07 12:38 run, all three PRs). PR checks fail with "The job was not started because your account is locked due to a billing issue" (no step ran). Fix the GitHub billing for the Smarthinkerz account. Until then this agent verifies locally with the exact CI steps (npm ci, npm audit high, typecheck, lint, test, build) before merging.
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
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (75 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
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
2. Re check deployments; if a live URL is known, smoke test /, /login, /forgot-password, /reset-password, /settings, /stores, /campaigns, /orchestration, /dashboard, /auth/callback, /api/health.
3. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
4. i18n: funnel flow template names, triggers and step labels (lib/funnel/flows.ts) and the sample product names in the Orchestration landing panel are English only in ar and ja; move them to translation keys.
5. Honesty: the funnel flow simulation (lib/funnel/flows.ts fixed open, click and conversion rates, AOV 78) and the creative performance score (lib/creative/predict.ts) are heuristics; check the screens label them as estimates.
6. Auth: once Supabase is restored, test reset, change password, other session revoke and the local Sign out end to end.
7. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.
8. Settings: consider an email change flow (Supabase updateUser email with confirmation).

## Previous run (2026-12-07 06:39)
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


(Older run logs are in the git history of this branch.)
