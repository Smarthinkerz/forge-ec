# ForgeEC agent status

## Current run
- Started: 2026-12-08 12:38 Muscat (UTC+4)
- State: RUNNING

## Last run
- Started: 2026-12-08 06:38 Muscat (UTC+4)
- Finished: 2026-12-08 07:02 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 5831871 (merge of PR #82). GitHub CI still cannot start (account billing lock, job ran 0 steps on PR #81 and on main 2026-12-08 02:58 UTC); every CI step passed locally on each branch and on main after merge.

## Audited
- No open PRs at start; main 4817274. npm ci, npm audit (production) 0 vulnerabilities, typecheck clean, lint 0 errors and 1 warning (billing, unchanged), tests 462/462 at start and 471/471 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Creative studio: ads could only be written in English. The CTA was always English, and in the Arabic app the 600px banner overflowed its card and its left side was clipped (English and Arabic UI both affected; rtl hid the start of the text).
- Orchestration landing CTA (next step 4 from last run): it is never displayed, only fed into the rule of thumb score, so nothing user visible to fix.
- i18n sweep: campaigns (draft line and list), analytics attribution, the dashboard campaign table and stores printed raw codes (meta, catalog_sales, woocommerce) and "Custom store" in English in ar and ja.

## Fixed and merged
1. PR #81 agent/20261208-ad-language (8ab7d6f). Creative studio "Ad language" select (English, العربية, 日本語), default is the UI language. The AI is told to write every field in that language; CTA localized per channel; Arabic banner lays out right to left; Japanese headlines without spaces wrap; the banner sets its own direction and scales to the card width (fixes the clipping). Keyless sample copy is marked English left to right. 6 tests (stubbed fetch, no outbound requests); mutation checks fail them.
2. PR #82 agent/20261208-channel-labels-i18n (5831871). channel.*, objective.* and platform.custom keys in en, ar, ja; codeLabel() falls back to the raw code for unknown ingest channels; platformLabel() keeps product names (WooCommerce) and translates Custom store. 4 tests; mutation check fails one.
- All code only, no schema, payments, env or deploy change.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build (next start): /creative in ar and en (screenshots checked: Arabic banner right aligned with تسوّق الآن, Japanese CTA 今すぐショッピング, no clipping); /dashboard, /stores, /campaigns, /analytics all 200 in ar with translated channel and platform labels.

## Open pull requests
- None.

## Needs Fathi
0. GitHub Actions: CI does not run (still true 2026-12-07 18:39 run, PRs #76 to #78). PR checks fail with "The job was not started because your account is locked due to a billing issue" (no step ran). Fix the GitHub billing for the Smarthinkerz account. Until then this agent verifies locally with the exact CI steps (npm ci, npm audit high, typecheck, lint, test, build) before merging.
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
2. Re check deployments; if a live URL is known, smoke test /, /login, /forgot-password, /reset-password, /settings, /stores, /campaigns, /orchestration, /creative (try each ad language), /dashboard, /auth/callback, /api/health.
3. If Fathi answers item 17 (plan limits) or 18 (white label in the app shell), implement it.
4. Creative: brand guardrail banned words are English only (lib/creative/brand.ts); consider Arabic and Japanese lists, or a note that Arabic and Japanese copy is not scrubbed.
5. Orchestration: landing variant prompt has no language; consider the same ad language choice for landing copy.
6. Campaigns: the channel select uses English product names (Google Ads, Meta) while the creative studio transliterates them in ar; pick one convention.
7. A/B panel (components/creative/CreativeClient.tsx ABPanel) shows impressions, clicks and conversions from runABTest; confirm they are labeled as simulated, not real results.
8. Auth: once Supabase is restored, test reset, change password, other session revoke and the local Sign out end to end.
9. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-08 00:39)
- Finished 00:50 Muscat. Main 4817274. Merged:
1. PR #79 agent/20261208-orch-score-estimate (e28f9f3). orch.score now "estimated score"; rule of thumb note under real variants. 2 tests.
2. PR #80 agent/20261208-creative-labels-i18n (4817274). Channel and format labels translated; keyless copy shows Sample badge and translated note. 3 tests.
- All code only, no schema, payments, env or deploy change.

(Older run logs are in the git history of this branch.)
