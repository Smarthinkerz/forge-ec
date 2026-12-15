import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// lib/agents/snapshots.ts turns per channel metrics into the campaign
// snapshots the agent reasons over (ROAS, previous ROAS, daily budget), and
// lib/messaging picks a sandbox or live email/SMS adapter. Env values are
// placeholders, the session and database are in memory fakes, fetch is stubbed.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
const realError = console.error;
const outbound: string[] = [];
const ORG = "22222222-2222-4222-8222-222222222222";

function dbReturning(result: { data: unknown; error: { message: string } | null }) {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "range"]) chain[m] = () => chain;
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { from: () => chain };
}

const row = (date: string, platform: string, spend: number, revenue: number, clicks = 10, conversions = 1) =>
  ({ date, spend, revenue, clicks, conversions, campaigns: { channels: { platform } } });

let getAgentSnapshots: typeof import("../lib/agents/snapshots").getAgentSnapshots;
let setOrg: typeof import("../lib/authz").setOrgResolverForTests;
let setDb: typeof import("../lib/analytics-engine/source").setAnalyticsDbForTests;
let demoChannelPeriods: typeof import("../lib/demo-analytics").demoChannelPeriods;
let registry: typeof import("../lib/messaging/registry");
let real: typeof import("../lib/messaging/real");
let mock: typeof import("../lib/messaging/mock");

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  globalThis.fetch = (async (i: string | URL | Request) => { outbound.push(String(i)); throw new Error("no network"); }) as typeof fetch;
  console.error = () => {};
  ({ getAgentSnapshots } = await import("../lib/agents/snapshots"));
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  ({ setAnalyticsDbForTests: setDb } = await import("../lib/analytics-engine/source"));
  ({ demoChannelPeriods } = await import("../lib/demo-analytics"));
  registry = await import("../lib/messaging/registry");
  real = await import("../lib/messaging/real");
  mock = await import("../lib/messaging/mock");
  setOrg(async () => ({ orgId: ORG, orgName: "Acme", role: "owner" }));
});

after(() => {
  setOrg(); setDb();
  globalThis.fetch = realFetch;
  console.error = realError;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

test("snapshots compute ROAS, previous ROAS and daily budget from the org's own metrics", async () => {
  setDb(dbReturning({ data: [
    row("2026-11-01", "meta", 100, 200), row("2026-11-02", "meta", 100, 200), row("2026-11-03", "meta", 100, 200),
    row("2026-11-04", "meta", 100, 300, 20, 3), row("2026-11-05", "meta", 100, 300, 20, 3), row("2026-11-06", "meta", 80, 300, 20, 3),
    row("2026-11-06", "google", 1400, 0, 50, 0),
  ], error: null }));
  const r = await getAgentSnapshots();
  assert.equal(r.isReal, true);
  assert.equal(r.failed, undefined);
  const meta = r.snapshots.find((s) => s.channel === "meta")!;
  assert.equal(meta.roas, 3.21);            // 900 / 280, two decimals
  assert.equal(meta.prevRoas, 2);           // 600 / 300
  assert.equal(meta.spend, 280);
  assert.equal(meta.conversions, 9);
  assert.equal(meta.clicks, 60);
  assert.equal(meta.budgetDaily, 93);       // 280 over the 3 days Nov 4 to 6
  assert.equal(meta.status, "active");
  assert.equal(meta.name, "meta campaigns");
  const google = r.snapshots.find((s) => s.channel === "google")!;
  assert.equal(google.roas, 0);             // spend with no revenue
  assert.equal(google.prevRoas, 0);         // no previous spend: previous equals current
  assert.equal(google.budgetDaily, 467);    // 1400 over the same 3 days
  assert.deepEqual(outbound, []);
});

test("a steady 100 a day reads as 100 a day, whatever length of history the org has", async () => {
  for (const days of [10, 28, 40, 90]) {
    setDb(dbReturning({ data: Array.from({ length: days }, (_, i) =>
      row(new Date(Date.UTC(2026, 10, 30) - i * 86_400_000).toISOString().slice(0, 10), "meta", 100, 300)), error: null }));
    const r = await getAgentSnapshots();
    assert.equal(r.snapshots[0].budgetDaily, 100, `${days} days`);
  }
});

test("a small channel shows what it really spends, not the minimum budget", async () => {
  setDb(dbReturning({ data: Array.from({ length: 28 }, (_, i) =>
    row(new Date(Date.UTC(2026, 10, 30) - i * 86_400_000).toISOString().slice(0, 10), "meta", 8, 30)), error: null }));
  assert.equal((await getAgentSnapshots()).snapshots[0].budgetDaily, 8);
});

test("snapshots fail closed on a database error, with no sample numbers", async () => {
  setDb(dbReturning({ data: null, error: { message: "db down" } }));
  assert.deepEqual(await getAgentSnapshots(), { snapshots: [], isReal: false, failed: true });
});

test("too little data falls back to the labeled sample periods", async () => {
  setDb(dbReturning({ data: [row("2026-11-01", "meta", 10, 20)], error: null }));
  const r = await getAgentSnapshots();
  assert.equal(r.isReal, false);
  assert.deepEqual(r.snapshots.map((s) => s.channel), demoChannelPeriods.map((c) => c.channel));
  for (const s of r.snapshots) assert.ok(s.budgetDaily >= 20 && Number.isFinite(s.roas));
});

test("the messaging registry only picks a live adapter with every credential", () => {
  assert.equal(registry.getMessagingAdapter("mailchimp", { apiKey: "k" }).provider, "mock");
  assert.equal(registry.getMessagingAdapter("mailchimp", { apiKey: "k", serverPrefix: "us1", listId: "l" }).provider, "mailchimp");
  assert.equal(registry.getMessagingAdapter("twilio", { accountSid: "a", authToken: "t" }).provider, "mock");
  assert.equal(registry.getMessagingAdapter("twilio", { accountSid: "a", authToken: "t", fromNumber: "+1" }).provider, "twilio");
  assert.equal(registry.getMessagingAdapter("klaviyo", { apiKey: "" }).provider, "mock");
  assert.equal(registry.getMessagingAdapter("mock").provider, "mock");
  assert.deepEqual(registry.MESSAGING_PROVIDERS.map((p) => p.id), ["klaviyo", "mailchimp", "twilio"]);
});

test("live messaging adapters reject instead of inventing an audience, with no network call", async () => {
  const adapters = [new real.KlaviyoAdapter(), new real.MailchimpAdapter(), new real.TwilioAdapter()];
  assert.deepEqual(adapters.map((a) => a.channel), ["both", "email", "sms"]);
  for (const a of adapters) {
    const creds = Object.fromEntries(a.requiredCredentials.map((k) => [k, "placeholder"]));
    assert.equal(a.isConfigured(creds), true);
    await assert.rejects(a.getAudienceSize(), /not implemented yet/);
  }
  assert.deepEqual(outbound, []);
});

test("the sandbox adapter needs no credentials and returns a fixed sample audience", async () => {
  const m = new mock.MockMessagingAdapter("sms");
  assert.equal(m.channel, "sms");
  assert.equal(m.isConfigured(), true);
  assert.deepEqual(m.requiredCredentials, []);
  const n = await m.getAudienceSize();
  assert.equal(n, await new mock.MockMessagingAdapter().getAudienceSize());
  assert.ok(Number.isInteger(n) && n > 0);
});
