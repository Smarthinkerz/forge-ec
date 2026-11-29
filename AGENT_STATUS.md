# ForgeEC agent status

## Current run
- Started: 2026-11-30 00:39 Muscat (UTC+4)
- State: IN PROGRESS

## Last run
- Started: 2026-11-30 00:23 Muscat (UTC+4)
- Finished: 2026-11-30 00:34 Muscat (UTC+4)
- State: FINISHED
- Main at end of run: 1232183 (merge of PR #2)

## Audited
- npm ci, typecheck (clean), tests (48/48 at start, 62/62 at end), production build (green).
- Lint: not configured. `next lint` is deprecated in Next 15.5 and prompts interactively; no ESLint config or dependency in the repo.
- Read README, docs/, marketing page, i18n (en, ar, ja: all 246 keys present in every locale).
- Security review of every API route and server action, RLS policies in supabase/schema.sql, billing routes (read only).

## Fixed and merged
1. PR #1 agent/20261130-secure-ingest-endpoints (merged, f69c8a6)
   /api/track and /api/webhooks/store wrote with the service role using an org_id from the request body, unauthenticated. Now require an API key when the DB is configured, org comes from the key, mismatched org_id rejected, store ownership checked, store webhook upserts by external_id (old onConflict id always duplicated). 9 tests, in memory store, no network.
2. PR #2 agent/20261130-rbac-server-actions (merged, 1232183)
   No server action checked roles: viewers could mint API keys and change branding via the service role; any member could connect/delete stores and run autonomous agents; signed out visitors could trigger live store fetches to arbitrary URLs. Added lib/authz (decide + authorize) and settings.manage permission; sandbox flows stay open but only persist for permitted members. 5 tests.

## Verified live
- Not verified. Railway (railway-app bot) has not created any deployment since 2026-06 (last on f93561b, statuses inactive), and no Vercel project exists for ForgeEC. The live URL is not discoverable from the repo. Nothing was deployed by this run beyond merging to main.

## Open pull requests
- None.

## Needs Fathi
1. Payments, free plan upgrade: /api/checkout grants any paid plan for free ("simulated") whenever Tap keys are missing but the Supabase service role is set. If production runs without TAP_SECRET_KEY, any signed up user can self upgrade. Suggest gating simulation behind an explicit flag (for example BILLING_SIMULATE=1) and never in production. Not changed (payments).
2. Payments: /api/webhooks/billing dedupes with an in memory Set (lost on restart, per instance) and trusts plan/org from the body after HMAC. Consider using processed_webhook_events like the Tap webhook. Not changed.
3. Database migration: RLS lets any member (including viewer) insert/update/delete stores, products, channels, campaigns, creatives, metrics directly with their own session. Role aware policies need a production migration.
4. Deploy: Railway is not deploying main (no deployments since June). Please confirm whether ForgeEC is still hosted on Railway, its live URL, and whether auto deploy is on. Supabase org restore and the csb-fra server are untouched.
5. Production env: existing callers of /api/track and /api/webhooks/store must now send an API key (create one in Settings). Tell any integration that posts to them.

## Next steps for the next run (in order)
1. Re-check main CI and any Railway deployment for 1232183; if a live URL is known, smoke test /, /login, /dashboard, /api/health.
2. Security: rate limit AI spending server actions (draft campaign, optimize product, creative, landing variants) per IP and per org; signed out visitors on a configured deployment can burn paid AI keys.
3. Security: SSRF guard for live store adapters (lib/stores/real.ts) - reject private, loopback and link local hosts in store URLs.
4. Set up ESLint (flat config with eslint-config-next) and add a lint step to CI.
5. Copy: remove dash characters (em and en dashes) from customer facing strings (121 lines in lib/i18n/index.ts, plus app/layout.tsx, login, checkout pages, several components), American English.
6. Stop tracking tsconfig.tsbuildinfo (modified by every build).
7. Tests: add route level tests for /api/v1/* auth and the readiness endpoint.
