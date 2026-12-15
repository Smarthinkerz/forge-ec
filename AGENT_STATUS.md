# ForgeEC agent status

## Last run
- Started: 2026-12-15 12:38 Muscat (UTC+4)
- Finished: 2026-12-15 13:02 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 73deb84 (merge of PR #135). GitHub "verify" green on PR #130 to #135 and on main; locally on that exact tree: typecheck clean, lint 0 errors (1 warning, Needs Fathi 8), tests 663/663, build green.
- Main at start: 43f74ef. npm audit (production) 0 vulnerabilities, typecheck clean, lint 0 errors, tests 644/644, build green.

## Audited
- No open PRs or issues. Deployments: still none since 2026-06-19 (f93561b). No live URL known. The June deployments were made by Railway (railway-app), not Vercel as earlier notes said. Forge-Ec and agile-presence are inactive; desirable-connection is still marked success, so it may still serve the June code.
- Code read of sign in context, public API, API keys, agent rules and guardrails, and the email link callback.
- Production build against a local stand in for Supabase: auth outage, database outage and recovery, in en, ar, ja, including 320px. This is a simulation, not a test of the real Supabase project.

## Fixed and merged (code only, no schema, payments, env or deploy change; no outbound requests in tests)
1. PR #130 (a8aafdc) translated error and not found pages. 5 new tests.
2. PR #131 (4b85481) an outage shows an error with retry instead of sample data or a trip to sign in; a user in several orgs always gets the first joined one. /api/checkout is not edited but shares the helper: in an outage it now errors instead of redirecting to sign in. 5 new tests.
3. PR #132 (44877f0) GET /api/v1/campaigns: newest first, limit and offset, next_offset, documented. 3 new tests.
4. PR #133 (b0c6df7) agent budgets: real daily spend (was never below 20); the ceiling and floor can no longer turn an increase into a cut or jump a small budget past the maximum change. 4 new tests.
5. PR #134 (1069c25) email confirmation and password reset links: in the Docker setup the callback redirected to https://0.0.0.0:3000. Reproduced, fixed, rechecked. 2 new tests.
6. PR #135 (73deb84) a failed API key lookup answers 503 with Retry-After, not 401. 1 new test (one old 401 assertion changed to 503 on purpose).

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.

## Open pull requests
- None.

## Needs Fathi
1. Payments: Stripe and Tap checkout are not implemented (lib/billing/providers/index.ts throws when STRIPE_SECRET_KEY or TAP_SECRET_KEY is set). Paid upgrades cannot work in production.
2. Payments copy: landing says "Upgrade or cancel anytime" (landing.pricingSub) and "Local currency (OMR, AED, SAR) available at checkout" (landing.priceNote) in en, ar, ja while checkout does not exist.
3. Payments: /api/checkout grants any paid plan for free ("simulated") when no billing key is set but the Supabase service role is set. Gate behind an explicit flag, never in production.
4. Payments: startCheckout (app/(app)/settings/actions.ts) has no authorization. Suggest authorize("billing.manage") and org id in session metadata.
5. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC; use processed_webhook_events like the Tap webhook. Neither payment webhook has a body size cap (lib/api/body.ts can be reused with req.text()).
6. Payments copy: dashes remain in app/checkout/success/page.tsx (its check mark circle also still uses white on orange, 2.84:1 dark theme; switch it to text-on-forge like the rest of the app, PR #100 and #104), lib/billing/providers/index.ts errors and the billing webhook demo note. The checkout pages (success, pending, cancelled) are English only in ar and ja.
7. Plans copy (lib/billing/plans.ts): Enterprise lists "Public API + SSO" and "Performance-fee billing"; neither SSO nor performance fee billing exists. Plan feature names also still use hyphens ("Multi-touch attribution", "White-label / agency", "Performance-fee billing"). The plan names, features and the "Free", "Custom" and "/mo" price text (displayPrice) are English only on the landing and Settings in ar and ja; I will translate them once you confirm the final feature list (no translation of claims that are not built).
8. Lint: last warning is an unused variable in components/billing/BillingClient.tsx (billing area). After it is removed CI can use eslint . --max-warnings 0.
9. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics, and manage api_keys directly. Role aware policies need a production migration. (The new save and pause actions check creative.edit and campaign.edit, but RLS alone would still let a viewer write those rows directly.)
10. API keys: no way to list or revoke API keys and no revoked_at column; a leaked key stays valid until the row is deleted by hand. Needs a production migration plus a settings screen.
11. Deploy: nothing has deployed main since June (f93561b), rechecked 2026-12-15 13:00. Those deployments came from Railway (projects Forge-Ec and agile-presence, now inactive, and desirable-connection, still marked success and possibly still serving the June code). Check in Railway whether the service is paused, out of credit or disconnected from GitHub, or say where the app should be hosted, and give the live URL; every fix since June only reaches users after a deploy. Three Railway projects point at this repo; probably only one is needed. Supabase org restore and csb-fra untouched.
12. NEXT_PUBLIC_APP_URL must be set in production: without it /api/checkout and /checkout/return (payments, not edited) redirect to the container's own address behind a proxy, the same fault fixed for email links in PR #134. Supabase auth settings (when the org is restored): add <app url>/auth/callback to allowed redirect URLs and set NEXT_PUBLIC_APP_URL (https). Email confirmation and the new password reset (PR #67) both return through it. Supabase's built in email sender has a low hourly cap; set up custom SMTP in Supabase Auth before launch so reset and confirmation emails arrive.
13. Production env and integrations: /api/health now reports only status, mode and coreReady (PR #58); use npm run preflight on the server for the per integration list. /api/track and /api/webhooks/store need an API key; /api/v1 endpoints need a key once the database is configured. WooCommerce and Magento store URLs must be public https. NEXT_PUBLIC_SUPABASE_URL is read at build time for the CSP connect-src.
14. Multi instance: rate limits (API, AI spend guard, store sync, sign in and sign up) are in memory per instance (bounded in size, PR #57; keyed on the proxy added client address, PR #60); Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) needed for more than one instance.
15. Product decision: ad channels, email and SMS, image generation and GA4 are sandbox only; tell the agent which channel to build first. Until one is live, agents can only recommend, campaign pause or resume only changes the saved status, and the dashboard only fills from metrics written by sandbox launches or ingest.
16. Product note: with Supabase configured, the landing "View demo" button leads to sign in. Decide whether to keep a public demo route.
17. Plan limits: the settings subtitle (billing.subtitle, en, ar, ja) says "Limits are enforced across the app", but no plan limit is checked anywhere (entitlements helpers unused). Decide: enforce limits server side (subscription logic, needs your go) or change the copy.
18. White label: branding (name, accent) saves and reloads in Settings but is not applied anywhere else (sidebar, emails, reports). The Enterprise plan lists "White-label / agency". Decide whether to apply it in the app shell next or soften the plan copy.
19. Database migration: store adapters fetch each product description, but the products table has no description column, so it is dropped on sync and the creative studio writes ads from the title and price only. Adding products.description (text, nullable) plus storing it on sync needs a production migration.
20. Hosting: rate limits and the AI spend guard now key on the x-forwarded-for entry added by your own proxy (PR #60). Vercel or a single nginx needs nothing. If the app sits behind two proxies (for example a CDN plus nginx on csb-fra), set the optional TRUSTED_PROXY_HOPS=2, otherwise all visitors would share one rate limit bucket.

21. Product note: the onsite personalization offer typed on Orchestration (PR #88) lives only in the browser session; it is a preview, not saved and not shown on the store. Saving offers per segment needs a table (production migration) and an onsite script; decide if wanted.

22. Currency: the app has no workspace currency setting; dashboard, analytics and now Agents all format money as USD. Store currency is saved per store. Decide whether money should follow the connected store's currency (code change only, I can do it once you confirm which store wins when there are several).

## Next steps for the next run (in order)
1. Wait for the GitHub "verify" check on each PR before merging; keep running the local steps too.
2. Re check deployments; if a live URL is known, smoke test every page and /api/health in en, ar and ja, both themes.
3. If Fathi answers item 7, 17, 18, 21 or 22, implement it.
4. Agents: a channel recommended for pause is still part of the portfolio reallocation in the same run, so one run can say both "pause" and "move budget". Leave paused candidates out of the reallocation.
5. Auth actions (updatePassword, change password, session revoke) still read a Supabase outage as an expired link or signed out; use the readUser helper from PR #131.
6. Ingest handlers: check that every database failure answers 503 with Retry-After, like PR #135.
7. Signed in states not checked: agents approve queue on a phone, viewer role, branding save.
8. Auth: once Supabase is restored, test reset, change password, other session revoke and Sign out end to end.
9. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

## Previous run (2026-12-15 06:38)
- Finished 07:25 Muscat. Main 43f74ef. Merged PR #126 (metrics paging), #127 (full catalog sync), #128 (agent daily budget), #129 (signed in screens). All code only.

## Previous run (2026-12-15 00:38)
- Finished 01:27 Muscat. Main 9d01046. Merged PR #123 (draft panel reflow), #124 (banner name), #125 (A/B table reflow). All code only.

## Previous run (2026-12-14 18:38)
- Finished 19:05 Muscat. Main 1222832. Merged PR #121 (ja narrow reflow), #122 (translated titles). All code only.

## Previous run (2026-12-14 12:38)
- Finished 13:00 Muscat. Main 0b76ec8. Merged PR #119 (reduced motion), #120 (busy keeps focus). All code only.

## Previous run (2026-12-14 06:38)
- Finished 07:20 Muscat. Main ea79eba. Merged PR #117 (settings busy and announce), #118 (demo banner landmark). All code only.

## Previous run (2026-12-14 00:38)
- Finished 01:03 Muscat. Main 711ecaf. Merged PR #115 (decide announce), #116 (skip link). All code only.

## Previous run (2026-12-13 18:38)
- Finished 19:02 Muscat. Main 5d5c2f9. Merged PR #111 (lint test children), #112 (inline busy), #113 (results announce), #114 (keyboard pass). All code only.

## Previous run (2026-12-13 12:38)
- Finished 13:11 Muscat. Main e6cd04e. Merged PR #107 (chart theme), #108 (phone header), #109 (error text contrast), #110 (busy buttons). All code only.

## Previous run (2026-12-13 06:38)
- Finished 07:18 Muscat. Main 0dc0d0c. Merged PR #102 (app mobile nav), #103 (header control labels), #104 (light theme contrast), #105 (chart text alternatives), #106 (forecast dashed). All code only.

## Previous run (2026-12-13 00:38)
- Finished 01:02 Muscat. Main 305a588. Merged PR #99 (a11y labels), #100 (brand contrast, on-forge token), #101 (landing mobile nav). All code only.

## Previous run (2026-12-09 18:38)
- Finished 18:58 Muscat. Main 46cd696. Merged PR #98 (merchant text direction). Code only.

## Previous run (2026-12-09 12:38)
- Finished 13:05 Muscat. Main 57e3519. Merged PR #95 (campaign draft name), #96 (RTL arrows), #97 (optimize language). All code only.

## Previous run (2026-12-09 06:38)
- Started: 2026-12-09 06:38 Muscat (UTC+4)
- Finished: 2026-12-09 07:02 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 6b1e84b (merge of PR #94). GitHub CI still blocked by the account billing lock (job "verify" ran 0 steps on 6b1e84b: "account is locked due to a billing issue"). Every CI step (npm ci, npm audit production, typecheck, lint, test, build) passed locally on each branch and on main after merge.
- Merged PR #91 (agents money and names), #92 (campaign channel select), #93 (store audit language), #94 (campaign draft language). All code only.

## Previous run (2026-12-09 00:38)
- Finished 01:08 Muscat. Main edab3ad. Merged:
1. PR #88 agent/20261209-merchant-offer (e53a3f1). Merchant offer input in banner preview, no promised free shipping. 5 tests.
2. PR #89 agent/20261209-agents-i18n (919f55f). Agents rationale, notes, skips, summary translated. 4 tests.
3. PR #90 agent/20261209-header-i18n (edab3ad). Header workspace fallback and role translated. 2 tests.
- All code only, no schema, payments, env or deploy change.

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
