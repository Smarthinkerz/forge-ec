import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// runAgentAction with a database configured and the analytics query failing:
// the run fails (the screen shows a translated error) instead of recommending
// from sample data for a real org. Env values are placeholders, the session
// and database are in memory fakes and fetch is stubbed. No network.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
const realError = console.error;
const outbound: string[] = [];
const ORG = "11111111-1111-4111-8111-111111111111";

function dbReturning(result: { data: unknown; error: { message: string } | null }) {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "range"]) chain[m] = () => chain;
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { from: () => chain };
}

let runAgentAction: typeof import("../app/(app)/agents/actions").runAgentAction;
let setOrg: typeof import("../lib/authz").setOrgResolverForTests;
let setDb: typeof import("../lib/analytics-engine/source").setAnalyticsDbForTests;

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  globalThis.fetch = (async (i: string | URL | Request) => { outbound.push(String(i)); throw new Error("no network"); }) as typeof fetch;
  console.error = () => {};
  ({ runAgentAction } = await import("../app/(app)/agents/actions"));
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  ({ setAnalyticsDbForTests: setDb } = await import("../lib/analytics-engine/source"));
  setOrg(async () => ({ orgId: ORG, orgName: "Acme", role: "owner" }));
});

after(() => {
  setOrg(); setDb();
  globalThis.fetch = realFetch;
  console.error = realError;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

test("a database error fails the agent run", async () => {
  setDb(dbReturning({ data: null, error: { message: "db down" } }));
  await assert.rejects(runAgentAction("suggest"), /Could not load campaign data/);
  assert.deepEqual(outbound, []);
});

test("an org with too little data still gets the labeled sample run", async () => {
  setDb(dbReturning({ data: [], error: null }));
  const r = await runAgentAction("suggest");
  assert.equal(r.isReal, false);
  assert.equal(r.run.level, "suggest");
  assert.deepEqual(outbound, []);
});
