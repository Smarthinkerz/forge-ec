import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { OrgContext } from "../lib/auth";
import type { AutonomyLevel } from "../lib/agents/types";

// runAgentAction with a database configured: members without
// agent.configure are downgraded to suggestions only, and unknown levels are
// rejected. Env values are placeholders, the session lookup is replaced and
// global fetch is stubbed, so nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

let actions: typeof import("../app/(app)/agents/actions");
let setOrg: (r?: () => Promise<OrgContext | null>) => void;
let setDb: (db?: { from: (t: string) => unknown }) => void;

// In memory analytics database with no rows: the agent uses the labeled sample.
function emptyDb() {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "range"]) chain[m] = () => chain;
  chain.then = (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null });
  return { from: () => chain };
}

const as = (role: OrgContext["role"] | null) =>
  setOrg(async () => (role ? { orgId: "11111111-1111-4111-8111-111111111111", orgName: "Acme", role } : null));

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "placeholder";
  globalThis.fetch = (async (input: string | URL | Request) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  actions = await import("../app/(app)/agents/actions");
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  ({ setAnalyticsDbForTests: setDb } = await import("../lib/analytics-engine/source"));
  setDb(emptyDb());
});

after(() => {
  setOrg();
  setDb();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; });

for (const role of ["viewer", "analyst", "editor"] as const) {
  for (const level of ["supervised", "autonomous"] as const) {
    test(`a ${role} asking for ${level} gets suggestions only`, async () => {
      as(role);
      const r = await actions.runAgentAction(level);
      assert.equal(r.downgraded, true);
      assert.equal(r.run.level, "suggest");
      assert.deepEqual(r.run.applied, []);
      assert.deepEqual(outbound, []);
    });
  }
}

test("suggest mode is never flagged as downgraded", async () => {
  as("viewer");
  const r = await actions.runAgentAction("suggest");
  assert.equal(r.downgraded, undefined);
  assert.equal(r.run.level, "suggest");
  assert.deepEqual(r.run.applied, []);
});

test("unknown autonomy levels are rejected", async () => {
  as("owner");
  for (const level of ["godmode", "", "SUPERVISED"]) {
    await assert.rejects(actions.runAgentAction(level as AutonomyLevel), /Unknown autonomy level/);
  }
  assert.deepEqual(outbound, []);
});
