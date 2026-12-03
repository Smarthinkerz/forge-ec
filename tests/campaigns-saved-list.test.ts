import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { OrgContext } from "../lib/auth";

// The campaigns screen loads the org's saved campaigns and stores pause or
// resume on the campaign row. Env values are placeholders, the session lookup
// and database client are in memory fakes, and global fetch is stubbed, so
// nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

let list: typeof import("../lib/campaigns/list");
let actions: typeof import("../app/(app)/campaigns/actions");
let setOrg: (r?: () => Promise<OrgContext | null>) => void;
let i18n: typeof import("../lib/i18n");

const ORG = "11111111-1111-4111-8111-111111111111";
const CAMP = "22222222-2222-4222-8222-222222222222";
const as = (role: OrgContext["role"] | null) =>
  setOrg(async () => (role ? { orgId: ORG, orgName: "Acme", role } : null));

type Result = { data: unknown; error: { message: string } | null };
function fakeDb(result: Result) {
  const calls: string[] = [];
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "limit", "update"]) {
    chain[m] = (...args: unknown[]) => { calls.push(`${m}:${JSON.stringify(args)}`); return chain; };
  }
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { db: { from: (table: string) => { calls.push(`from:${table}`); return chain; } }, calls };
}

const row = {
  id: CAMP, name: "Winter sale", objective: "traffic", status: "paused", budget_daily: "40", currency: "OMR",
  created_at: "2026-12-01T10:00:00Z", channels: { platform: "google" },
  metrics_daily: [
    { spend: "10.5", revenue: "42", impressions: 1000, clicks: 30, conversions: 2 },
    { spend: 9.5, revenue: 18, impressions: "500", clicks: "20", conversions: "1" },
  ],
};

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  globalThis.fetch = (async (input: string | URL | Request) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  list = await import("../lib/campaigns/list");
  actions = await import("../app/(app)/campaigns/actions");
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  i18n = await import("../lib/i18n");
});

after(() => {
  setOrg();
  list.setCampaignsDbForTests();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; list.setCampaignsDbForTests(); });

const quiet = () => { const orig = console.error; console.error = () => {}; return () => { console.error = orig; }; };

test("fetchSavedCampaigns scopes to the org, newest first, and throws on a database error", async () => {
  const ok = fakeDb({ data: [row], error: null });
  assert.equal((await list.fetchSavedCampaigns(ok.db, ORG)).length, 1);
  assert.ok(ok.calls.includes("from:campaigns"));
  assert.ok(ok.calls.includes(`eq:${JSON.stringify(["org_id", ORG])}`));
  assert.ok(ok.calls.includes(`order:${JSON.stringify(["created_at", { ascending: false }])}`));
  assert.ok(ok.calls.includes(`limit:${JSON.stringify([list.LIST_LIMIT])}`));
  await assert.rejects(list.fetchSavedCampaigns(fakeDb({ data: null, error: { message: "boom" } }).db, ORG), /campaigns/);
});

test("a saved campaign totals its recorded metrics and keeps its stored status", () => {
  const v = list.toCampaignView(row);
  assert.equal(v.dbId, CAMP);
  assert.equal(v.persisted, true);
  assert.equal(v.status, "paused");
  assert.equal(v.paused, true);
  assert.deepEqual(v.draft, { name: "Winter sale", channel: "google", objective: "traffic", budgetDaily: 40, currency: "OMR", audience: "" });
  assert.deepEqual(v.result, { impressions: 1500, clicks: 50, spend: 20, conversions: 3, revenue: 60, roas: 3 });
});

test("a campaign with no metrics shows zeros, not invented numbers", () => {
  const v = list.toCampaignView({ ...row, status: "ended", metrics_daily: null, channels: null });
  assert.deepEqual(v.result, { impressions: 0, clicks: 0, spend: 0, conversions: 0, revenue: 0, roas: 0 });
  assert.equal(v.status, "ended");
  assert.equal(v.draft.channel, "meta");
});

test("getSavedCampaigns returns the signed in org's campaigns", async () => {
  as("viewer");
  list.setCampaignsDbForTests(fakeDb({ data: [row], error: null }).db);
  const r = await list.getSavedCampaigns();
  assert.equal(r.failed, false);
  assert.deepEqual(r.campaigns.map((c) => c.draft.name), ["Winter sale"]);
  assert.deepEqual(outbound, []);
});

test("signed out visitors get an empty list without a database query", async () => {
  as(null);
  const f = fakeDb({ data: [row], error: null });
  list.setCampaignsDbForTests(f.db);
  assert.deepEqual(await list.getSavedCampaigns(), { campaigns: [], failed: false });
  assert.deepEqual(f.calls, []);
});

test("a database error is reported as failed, never as an empty list", async () => {
  as("owner");
  list.setCampaignsDbForTests(fakeDb({ data: null, error: { message: "down" } }).db);
  const restore = quiet();
  try {
    assert.deepEqual(await list.getSavedCampaigns(), { campaigns: [], failed: true });
  } finally { restore(); }
});

test("pause stores the status on the org's campaign row", async () => {
  as("editor");
  const f = fakeDb({ data: [{ id: CAMP }], error: null });
  list.setCampaignsDbForTests(f.db);
  assert.deepEqual(await actions.setCampaignPausedAction(CAMP, true), { ok: true, persisted: true });
  assert.ok(f.calls.includes(`update:${JSON.stringify([{ status: "paused" }])}`));
  assert.ok(f.calls.includes(`eq:${JSON.stringify(["id", CAMP])}`));
  assert.ok(f.calls.includes(`eq:${JSON.stringify(["org_id", ORG])}`));
  assert.ok(f.calls.includes(`in:${JSON.stringify(["status", ["active", "paused"]])}`));
  const g = fakeDb({ data: [{ id: CAMP }], error: null });
  list.setCampaignsDbForTests(g.db);
  assert.deepEqual(await actions.setCampaignPausedAction(CAMP, false), { ok: true, persisted: true });
  assert.ok(g.calls.includes(`update:${JSON.stringify([{ status: "active" }])}`));
  assert.deepEqual(outbound, []);
});

test("pause is refused for viewers and analysts and signed out visitors, before any query", async () => {
  for (const role of ["viewer", "analyst", null] as const) {
    as(role);
    const f = fakeDb({ data: [{ id: CAMP }], error: null });
    list.setCampaignsDbForTests(f.db);
    const r = await actions.setCampaignPausedAction(CAMP, true);
    assert.deepEqual(r, { ok: false, code: role ? "role" : "signed_out" });
    assert.deepEqual(f.calls, []);
  }
});

test("pause rejects bad input, other orgs' rows and database errors", async () => {
  as("admin");
  for (const [id, paused] of [["not-a-uuid", true], [CAMP, "yes"], [42, true]] as const) {
    assert.deepEqual(await actions.setCampaignPausedAction(id, paused), { ok: false, code: "invalid" });
  }
  list.setCampaignsDbForTests(fakeDb({ data: [], error: null }).db);
  assert.deepEqual(await actions.setCampaignPausedAction(CAMP, true), { ok: false, code: "not_found" });
  list.setCampaignsDbForTests(fakeDb({ data: null, error: { message: "down" } }).db);
  assert.deepEqual(await actions.setCampaignPausedAction(CAMP, true), { ok: false, code: "db" });
});

test("new messages exist in every locale without dash characters", () => {
  for (const key of ["campaigns.loadFailed", "campaigns.pauseFailed"]) {
    for (const l of i18n.LOCALES) {
      const msg = i18n.t(l, key);
      assert.ok(msg && msg !== key && msg.length > 10, `${key} ${l}`);
      assert.doesNotMatch(msg, /[‐-―-]/, `${key} ${l}`);
    }
  }
});

test("the campaigns page loads saved campaigns and the screen shows load and pause errors", () => {
  const page = readFileSync(new URL("../app/(app)/campaigns/page.tsx", import.meta.url), "utf8");
  assert.match(page, /getSavedCampaigns\(\)/);
  assert.match(page, /initial=\{saved\.campaigns\}/);
  assert.match(page, /loadFailed=\{saved\.failed\}/);
  const src = readFileSync(new URL("../components/campaigns/CampaignsClient.tsx", import.meta.url), "utf8");
  assert.match(src, /useState<LiveCampaign\[\]>\(initial\)/);
  assert.match(src, /role="alert"[^>]*>\{t\("campaigns\.loadFailed"\)\}/);
  assert.match(src, /role="alert"[^>]*>\{t\("campaigns\.pauseFailed"\)\}/);
  assert.match(src, /setCampaignPausedAction\(dbId, next\)/);
});
