# ForgeEC agent status

## Current run
- Started: 2026-11-30 06:39 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-11-30 00:39 Muscat (UTC+4)
- Finished: 2026-11-30 01:43 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 2985b13 (merge of PR #7)

## Audited
- npm ci, typecheck (clean), tests (62/62 at start, 81/81 at end), production build (green), lint (now configured: 0 errors, 23 warnings).
- Next steps from the previous run: SSRF in live store adapters, AI spend in server actions, ESLint, dashes in copy, tsbuildinfo, API route tests.
- Store adapters (lib/stores/real.ts), every server action calling an AI provider, i18n (en, ar, ja) and other customer facing strings, /api/v1 routes.

## Fixed and merged
1. PR #3 agent/20261130-store-ssrf-guard (merged, 7c9e2f1). Store URLs from users were fetched as is (loopback, private ranges, cloud metadata reachable). New lib/stores/netguard.ts: https only, DNS resolved and checked, redirects refused; Shopify domain must be *.myshopify.com, BigCommerce hash alphanumeric. Connect form fields moved to lib/stores/fields.ts so the client bundle has no server modules. 7 tests.
2. PR #4 agent/20261130-ai-spend-guard (merged, c78a5be). AI server actions (campaign draft, creative, landing variants, product optimize, site audit) spent paid keys for anyone. withAiBudget: signed out visitors on a configured deployment use the mock provider, members 100 calls per org per hour, open demo 20 per IP per hour, over quota falls back to mock; input clipped. 6 tests.
3. PR #5 agent/20261130-copy-no-dashes (merged, 1c10dba). Em and en dashes removed from en, ar, ja UI strings, page metadata, sample data, agent rationales and insights; test guards translations.
4. PR #6 agent/20261130-eslint (merged, 7293c2c). ESLint 9 flat config (next/core-web-vitals, next/typescript), npm run lint = eslint ., lint step in CI, tsconfig.tsbuildinfo untracked.
5. PR #7 agent/20261130-api-v1-tests (merged, 2985b13). 5 route tests for /api/v1.

## Verified live
- Not verified. No deployment since 2026-06-19 (Railway environments agile-presence, desirable-connection, Forge-Ec, all on f93561b). No Vercel project and no homepage URL for the repo. Merges to main did not trigger any deployment.

## Open pull requests
- None.

## Needs Fathi
1. Payments, free plan upgrade: /api/checkout grants any paid plan for free ("simulated") when Tap keys are missing but the Supabase service role is set. Gate simulation behind an explicit flag (for example BILLING_SIMULATE=1), never in production. Not changed.
2. Payments: /api/webhooks/billing dedupes in memory and trusts plan/org from the body after HMAC. Use processed_webhook_events like the Tap webhook. Not changed.
3. Payments copy: app/checkout/success/page.tsx still has a dash in the simulated checkout notice (left because it is in the checkout area).
4. Database migration: RLS lets any member (viewer included) write stores, products, channels, campaigns, creatives, metrics with their own session. Role aware policies need a production migration.
5. Deploy: Railway has not deployed main since June. Confirm hosting, live URL and auto deploy. Supabase org restore and csb-fra untouched.
6. Production env: /api/track and /api/webhooks/store need an API key (since PR #1). New since PR #3: WooCommerce and Magento store URLs must be public https; any saved store on http or a private host will fail re sync with a clear message.
7. Multi instance: rate limits (API and AI quota) are in memory per instance. For more than one instance set up Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN) and the limiter needs wiring.

## Next steps for the next run (in order)
1. Re check main CI for 2985b13 and re check for any deployment of main; if a live URL is known, smoke test /, /login, /dashboard, /api/health.
2. Lint cleanup: fix the 23 warnings (unused imports, any in adapter parsing), then make warnings fail CI.
3. Security: /api/v1/sustainability and /api/v1/campaigns are open without a key on configured deployments (sample data only); decide whether to require a key when the DB is configured.
4. Tests: readiness endpoint /api/health route test; server action authorization tests for stores actions (connect, resync, delete) with mocked auth.
5. Advertised features: audit README and landing claims (100+ locales on roadmap, GA4, Stripe, messaging and channel adapters marked not implemented) against what works; make sure copy labels them as sandbox or roadmap.
6. Remove dashes from remaining customer visible error strings in lib (adapter "not implemented" errors, billing provider errors, API demo note).
