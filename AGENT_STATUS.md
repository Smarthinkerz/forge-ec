# ForgeEC agent status

## Current run
- Started: 2026-12-14 00:38 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-12-13 18:38 Muscat (UTC+4)
- Finished: 2026-12-13 19:02 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 5d5c2f9 (merge of PR #114). GitHub Actions runs again: job "verify" green on PRs #112, #113, #114 and on main 5d5c2f9 (all steps). Every CI step also passed locally on each branch and on main.

## Audited
- No open PRs and no replies from Fathi on GitHub since the last run.
- Main e6cd04e at start: npm ci ok, npm audit (production) 0 vulnerabilities, typecheck clean, tests 573/573, build green, but LINT FAILED: 2 errors (react/no-children-prop) in tests/busy-buttons.test.ts added by PR #110 last run. Fixed first.
- Found: Button silently dropped aria-label (TypeScript does not check hyphenated props), so the Creative archive button never got its row name.
- Found: campaign pause or resume, creative save and archive, store resync and remove had no busy state, no double click guard and no row name; two store rows could run at once and overwrite each other's busy state.
- Found: AI results (Creative, Agents, Campaigns draft and launch, Orchestration flow and landing) arrived with no screen reader announcement.
- Found: 15 selects and inputs set outline-none with no focus style (keyboard focus invisible); picker buttons (store platform, agent autonomy, orchestration segment) did not expose the selected option; the Stores form close (X) and Settings API key copy buttons had no name.
- Deployments: still none since 2026-06-19 (f93561b). No live URL known.

## Fixed and merged
1. PR #111 agent/20261213-lint-test-children (e0fbd47). Lint green again (test calls Button directly).
2. PR #112 agent/20261213-inline-busy (7aa785b). Busy state, double click guard and row names on row buttons; Button forwards aria-label. 5 tests.
3. PR #113 agent/20261213-results-announce (b7f34f1). LiveStatus polite region announces AI results in en, ar, ja. 3 tests.
4. PR #114 agent/20261213-keyboard-pass (5d5c2f9). Global visible focus outline, aria-pressed on pickers, names for close and copy buttons (en, ar, ja). 3 tests.
- All code only, no schema, payments, env or deploy change. No outbound requests in tests. Tests 584/584 on main.

## Verified live
- Not verified. No live URL known and no deployment of main since 2026-06-19.
- Local production build (next start, demo mode): /, /stores, /campaigns, /creative, /api/health 200. Playwright: status region reads "Campaign draft is ready below.", "New creative is ready below.", "Agent run finished. The results are below." after the click; a focused select shows a 2px forge outline; Shopify picker aria-pressed=true; close button named. axe-core WCAG A and AA 0 violations on /stores, /agents, /orchestration, /settings, /creative, /campaigns in en and ar (after the fade in animation settles).

## Open pull requests
- None.

## Needs Fathi
0. GitHub Actions: RESOLVED. CI runs again since 2026-12-13 about 18:48 Muscat; job "verify" passed every step (npm ci, audit, typecheck, lint, test, build) on PRs #112 to #114 and on main 5d5c2f9. Thank you.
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
11. Deploy: nothing has deployed main since June (f93561b), rechecked 2026-12-13 12:38. The GitHub deployments name Vercel projects Forge-Ec, agile-presence and desirable-connection, but none is in the Vercel team connected to these runs. Confirm hosting, live URL and auto deploy; every fix since June (about 90 PRs) only reaches users after a deploy. Supabase org restore and csb-fra untouched.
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

22. Currency: the app has no workspace currency setting; dashboard, analytics and now Agents all format money as USD. Store currency is saved per store. Decide whether money should follow the connected store's currency (code change only, I can do it once you confirm which store wins when there are several).

## Next steps for the next run (in order)
1. CI works again: wait for the GitHub "verify" check to be green on each PR before merging (this run merged right after the local checks; CI later passed on all of them). Keep running the local steps too.
2. Re check deployments; if a live URL is known, smoke test /, /login, /forgot-password, /reset-password, /settings, /stores, /campaigns, /orchestration, /creative, /analytics, /agents, /dashboard, /auth/callback, /api/health in en, ar and ja, both themes.
3. If Fathi answers item 7 (plan feature list), 17 (plan limits), 18 (white label in the app shell), 21 (saved offers) or 22 (currency), implement it.
4. Keyboard pass part 2: focus order and RTL arrow keys on every app page with a real keyboard walk (Playwright Tab sequence) in en and ar; skip link to main content; return focus to the picker after closing the Stores credentials form.
5. Agents approve and dismiss buttons, Creative A/B run and Campaigns budget allocator: check busy state and announcements like PR #112 and #113.
6. Auth: once Supabase is restored, test reset, change password, other session revoke and the local Sign out end to end.
7. Security: plan the CSP move from report only to enforcing with nonces once a live site is available.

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
