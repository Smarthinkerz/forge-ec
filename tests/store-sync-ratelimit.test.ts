import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { OrgContext } from "../lib/auth";

// Live store connects and resyncs pull the whole catalog from a caller
// supplied store API. They are capped per organization (or per client address
// on an open demo deployment) so the server cannot be looped against a third
// party store. Env values are placeholders, DNS and fetch are stubbed, so
// nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

type Actions = typeof import("../app/(app)/stores/actions");
type Limits = typeof import("../lib/stores/limits");
let actions: Actions;
let limits: Limits;
let setOrg: (r?: () => Promise<OrgContext | null>) => void;
let resetRate: () => void;
let setResolver: (r?: (h: string) => Promise<string[]>) => void;

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "33333333-3333-4333-8333-333333333333";
const asOwner = (orgId: string) => setOrg(async () => ({ orgId, orgName: "Acme", role: "owner" }));
const liveShopify = { shop: "acme.myshopify.com", accessToken: "placeholder" };

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "placeholder";
  globalThis.fetch = (async (input: string | URL | Request) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  actions = await import("../app/(app)/stores/actions");
  limits = await import("../lib/stores/limits");
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  ({ _resetRateLimit: resetRate } = await import("../lib/security/ratelimit"));
  ({ setResolverForTests: setResolver } = await import("../lib/stores/netguard"));
  setResolver(async () => ["8.8.8.8"]); // a public address; fetch is stubbed so it is never contacted
});

after(() => {
  setOrg();
  setResolver();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; resetRate(); });

test("an organization gets the hourly quota of live connects, then a translated rateLimited code with no fetch", async () => {
  asOwner(ORG_A);
  for (let i = 0; i < limits.STORE_SYNC_ORG_HOURLY; i++) {
    const r = await actions.connectStore("shopify", liveShopify, { mode: "live", save: false });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "connectionFailed", r.error); // reached the (stubbed) network
  }
  const before = outbound.length;
  assert.ok(before > 0, "the allowed attempts reached the stubbed fetch");
  const r = await actions.connectStore("shopify", liveShopify, { mode: "live", save: false });
  assert.deepEqual(r, { ok: false, error: limits.STORE_RATE_LIMITED, code: "rateLimited" });
  assert.equal(outbound.length, before, "no store request once over the quota");
});

test("the quota is per organization", async () => {
  for (let i = 0; i < limits.STORE_SYNC_ORG_HOURLY; i++) assert.equal(limits.allowStoreSync({ orgId: ORG_A }), true);
  assert.equal(limits.allowStoreSync({ orgId: ORG_A }), false);
  assert.equal(limits.allowStoreSync({ orgId: ORG_B }), true);
});

test("open demo deployments are capped per client address", () => {
  for (let i = 0; i < limits.STORE_SYNC_IP_HOURLY; i++) assert.equal(limits.allowStoreSync({ ip: "198.51.100.7" }), true);
  assert.equal(limits.allowStoreSync({ ip: "198.51.100.7" }), false);
  assert.equal(limits.allowStoreSync({ ip: "198.51.100.8" }), true);
  // An empty address shares one bucket instead of escaping the cap.
  for (let i = 0; i < limits.STORE_SYNC_IP_HOURLY; i++) limits.allowStoreSync({ ip: "" });
  assert.equal(limits.allowStoreSync({ ip: "" }), false);
});

test("the sandbox demo is not counted against the quota", async () => {
  asOwner(ORG_A);
  for (let i = 0; i < limits.STORE_SYNC_ORG_HOURLY + 5; i++) {
    const r = await actions.connectStore("shopify", liveShopify, { mode: "sandbox" });
    assert.equal(r.ok, true);
  }
  assert.equal(limits.allowStoreSync({ orgId: ORG_A }), true);
  assert.deepEqual(outbound.filter((u) => !u.startsWith("https://placeholder.invalid")), []);
});

test("resync checks the quota after loading credentials and before syncing", () => {
  const src = readFileSync("app/(app)/stores/actions.ts", "utf8");
  const body = src.slice(src.indexOf("export async function resyncStore"), src.indexOf("export async function deleteStore"));
  const guard = body.indexOf("allowLiveSync(org.orgId)");
  assert.ok(guard > body.indexOf("decryptJSON"), "after credentials are loaded");
  assert.ok(guard < body.indexOf("syncProducts("), "before the store is fetched");
});

test("store actions file still exports only async functions", () => {
  const src = readFileSync("app/(app)/stores/actions.ts", "utf8");
  assert.doesNotMatch(src, /^export (const|let|var|class) /m);
});
