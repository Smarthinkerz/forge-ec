# ForgeEC agent status

## Current run
- Started: 2026-12-09 06:38 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-12-09 00:38 Muscat (UTC+4)
- Finished: 2026-12-09 01:08 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: edab3ad (merge of PR #90). GitHub CI still blocked by the account billing lock (job "verify" ran 0 steps on main edab3ad). Every CI step (npm ci, npm audit production, typecheck, lint, test, build) passed locally on each branch and on main after merge.

## Audited
- No open PRs at start; main ba52a76. npm ci, npm audit (production) 0 vulnerabilities, typecheck clean, lint 0 errors and 1 warning (billing, unchanged), tests 493/493 at start and 504/504 at end, production build green.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.
- Next step 4 (orchestration offers): the onsite banner preview showed fixed offers the merchant never set (10% off today, free shipping on the first order, loyalty points); the new visitor headline promised free shipping.
- Next step 5 (English only server copy): the Agents screen showed rationale, guardrail notes, skip reasons, run summary and hyphenated rule codes in English in every language, with dashes ("clamped to -50%", "no-op", "higher-ROAS"); English labels "conf", "/day", "rule:".
- New finding: the app header showed "Demo workspace" and the raw role (owner, viewer) in English in ar and ja.

## Fixed and merged
1. PR #88 agent/20261209-merchant-offer (e53a3f1). Per segment "Your offer" input; the merchant's text replaces the sample in the banner preview, otherwise the sample is labeled as an example ForgeEC never promises. New visitor headline no longer promises free shipping (en, ar, ja). 5 tests; reverting the component fails one.
2. PR #89 agent/20261209-agents-i18n (919f55f). Rules record values, guardrails record note and skip codes; lib/agents/text.ts renders rationale, notes, skips, summary, rule names and "Portfolio" in en, ar, ja. English audit and API text reworded without hyphens. 4 tests; reverting the component fails one.
3. PR #90 agent/20261209-header-i18n (edab3ad). Header workspace fallback and member role translated. 2 tests; reverting fails one.
- All code only, no schema, payments, env or deploy change.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build (next start), 390px: /orchestration in en and ar (offer input, example label, merchant offer replaces sample, RTL), /agents in ar and ja after a run (all action text translated). No horizontal scroll.

## Open pull requests
- None.

## Needs Fathi
0. GitHub Actions: CI does not run (still true 2026-12-09 00:38 run, PRs #88, #89, #90 and main edab3ad, job "verify" ran 0 steps). PR checks fail with "The job was not started because your account is locked due to a billing issue" (no step ran). Fix the GitHub billing for the Smarthinkerz account. Until then this agent verifies locally with the exact CI steps (npm ci, npm audit high, typecheck, lint, test, build) before merging.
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
11. Deploy: nothing has deployed main since June (f93561b). The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (80 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
12. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https). Email confirmation and the new password reset (PR #67) both return through it. Supabase's built in email sender has a low hourly cap; set up custom SMTP in Supabase Auth before launch so reset and confirmation emails arrive.
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits (API, AI spend guard, store sync, sign in and sign up) are in memory per instance (bounded in size, PR #57; keyed on the proxy added client address, PR #60); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.
20. Hosting: rate limits and the AI spend guard now key on the x-forwarded-for entry added by your own proxy (PR #60). Vercel or a single nginx needs nothing. If the app sits behind two proxies (for example a CDN plus nginx on csb-fra), set the optional TRUSTED_PROXY_HOPS=2, otherwise all visitors would share one rate limit bucket.

21. Product note: the onsite personalization offer typed on Orchestration (PR #88) lives only in the browser session; it is a preview, not saved and not shown on the store. Saving offers per segment needs a table (production migration) and an onsite script; decide if wanted.

## Next steps for the next run (in order)
1. Check whether GitHub Actions runs again; keep verifying every CI step locally until it does.
2. Re check deployments; if a live URL is known, smoke test /, /login, /forgot-password, /reset-password, /settings, /stores, /campaigns, /orchestration (offer input, each landing language), /creative (each ad language, simulated A/B), /analytics (insights in ar and ja), /agents (ar and ja run), /dashboard, /auth/callback, /api/health.
3. If Fathi answers item 17 (plan limits), 18 (white label in the app shell) or 21 (saved offers), implement it.
4. Agents: budget amounts are shown with a hard coded "$" and sample campaign names ("google campaigns") come from sample data in English; use the store currency (formatMoney) and translate sample names. Reallocation shifts show negative numbers with a minus sign; consider "less" or "more" wording.
5. Campaigns: the channel select uses English product names (Google Ads, Meta) while the creative studio transliterates them in ar; pick one convention.
6. Sweep remaining server generated English (stores audit findings, campaign builder output, dashboard) for ar and ja.
7. Auth: once Supabase is restored, test reset, change password, other session revoke and the local Sign out end to end.
8. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-08 18:38)
- Finished 18:56 Muscat. Main ba52a76. Merged:
1. PR #86 agent/20261208-no-invented-claims (c03d0ef). Shared honesty rule in creative and channel optimization prompts. 4 tests.
2. PR #87 agent/20261208-insights-i18n (ba52a76). Analytics insights translated in en, ar, ja. 4 tests.
- All code only, no schema, payments, env or deploy change.

## Previous run (2026-12-08 12:38)
- Finished 13:00 Muscat. Main 6cc8511. Merged:
1. PR #83 agent/20261208-ab-simulated-label (9809b02). Simulated A/B labels, translated recommendation. 4 tests.
2. PR #84 agent/20261208-guardrails-multilingual (69ab088). Arabic and Japanese banned words, Unicode matcher. 6 tests.
3. PR #85 agent/20261208-landing-language (6cc8511). Landing language picker, no invented proof. 4 tests.
- All code only, no schema, payments, env or deploy change.

## Earlier run (2026-12-08 06:38)
- Finished 07:02 Muscat. Main 5831871. Merged:
1. PR #81 agent/20261208-ad-language (8ab7d6f). Creative studio ad language select (en, ar, ja), localized CTA, right to left Arabic banner, banner clipping fixed. 6 tests.
2. PR #82 agent/20261208-channel-labels-i18n (5831871). channel, objective and platform labels translated in en, ar, ja. 4 tests.
- All code only, no schema, payments, env or deploy change.

(Older run logs are in the git history of this branch.)
