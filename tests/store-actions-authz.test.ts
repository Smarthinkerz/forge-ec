import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { OrgContext } from "../lib/auth";

// Server actions are public POST endpoints. With a database configured, the
// store actions must refuse callers without store.connect before touching the
// network or the database. Env values are placeholders, the session lookup is
// replaced and global fetch is stubbed, so nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

type Actions = typeof import("../app/(app)/stores/actions");
let actions: Actions;
let setOrg: (r?: () => Promise<OrgContext | null>) => void;
let DENY_ROLE: string, DENY_SIGNED_OUT: string;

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
  actions = await import("../app/(app)/stores/actions");
  ({ setOrgResolverForTests: setOrg, DENY_ROLE, DENY_SIGNED_OUT } = await import("../lib/authz"));
});

after(() => {
  setOrg();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; });

const liveShopify = { shop: "acme.myshopify.com", accessToken: "placeholder" };

test("live connect is refused for signed out visitors", async () => {
  as(null);
  const r = await actions.connectStore("shopify", liveShopify, { mode: "live", save: true });
  assert.deepEqual(r, { ok: false, error: DENY_SIGNED_OUT, code: "signedOut" });
  assert.deepEqual(outbound, []);
});

for (const role of ["viewer", "editor"] as const) {
  test(`live connect is refused for a ${role}`, async () => {
    as(role);
    const r = await actions.connectStore("shopify", liveShopify, { mode: "live", save: true });
    assert.deepEqual(r, { ok: false, error: DENY_ROLE, code: "role" });
    assert.deepEqual(outbound, []);
  });

  test(`resync and delete are refused for a ${role}`, async () => {
    as(role);
    assert.deepEqual(await actions.resyncStore("22222222-2222-4222-8222-222222222222"), { ok: false, error: DENY_ROLE, code: "role" });
    assert.deepEqual(await actions.deleteStore("22222222-2222-4222-8222-222222222222"), { ok: false, error: DENY_ROLE, code: "role" });
    assert.deepEqual(outbound, []);
  });
}

test("resync and delete are refused for signed out visitors", async () => {
  as(null);
  assert.deepEqual(await actions.resyncStore("22222222-2222-4222-8222-222222222222"), { ok: false, error: DENY_SIGNED_OUT, code: "signedOut" });
  assert.deepEqual(await actions.deleteStore("22222222-2222-4222-8222-222222222222"), { ok: false, error: DENY_SIGNED_OUT, code: "signedOut" });
  assert.deepEqual(outbound, []);
});

test("listing saved stores is refused for signed out visitors", async () => {
  as(null);
  assert.deepEqual(await actions.listSavedStores(), []);
  assert.deepEqual(outbound, []);
});

test("the sandbox demo stays open to signed out visitors and persists nothing", async () => {
  as(null);
  const r = await actions.connectStore("shopify", liveShopify, { mode: "sandbox" });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.result.mode, "sandbox");
    assert.equal(r.result.persisted, false);
    assert.equal(r.result.credentialsSaved, false);
    assert.ok(r.result.products.length > 0);
  }
  assert.deepEqual(outbound, []);
});
