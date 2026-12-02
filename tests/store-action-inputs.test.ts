import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { OrgContext } from "../lib/auth";
import { parseStoreConnect, isStoreId, STORE_INVALID, STORE_ID_INVALID, MAX_CREDENTIAL_LENGTH } from "../lib/validation/actions";

// Store server actions are public POST endpoints. Unknown platforms, odd
// credential shapes and malformed store ids must be refused before any
// adapter, network call or database query runs. Env values are placeholders
// and global fetch is stubbed, so nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

type Actions = typeof import("../app/(app)/stores/actions");
let actions: Actions;
let setOrg: (r?: () => Promise<OrgContext | null>) => void;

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
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  setOrg(async () => ({ orgId: "11111111-1111-4111-8111-111111111111", orgName: "Acme", role: "owner" }));
});

after(() => {
  setOrg();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; });

test("parseStoreConnect keeps only the platform's credential fields", () => {
  const r = parseStoreConnect("shopify", { shop: " acme.myshopify.com ", accessToken: "t", baseUrl: "http://10.0.0.1", extra: "x" }, { mode: "live", save: true });
  assert.deepEqual(r, { ok: true, platform: "shopify", creds: { shop: "acme.myshopify.com", accessToken: "t" }, mode: "live", save: true });
});

test("parseStoreConnect refuses unknown platforms and prototype keys", () => {
  for (const p of ["__proto__", "constructor", "toString", "SHOPIFY", "", 1, null, undefined]) {
    assert.deepEqual(parseStoreConnect(p, {}, { mode: "sandbox" }), { ok: false, error: STORE_INVALID });
  }
});

test("parseStoreConnect refuses non string and oversized credentials", () => {
  assert.deepEqual(parseStoreConnect("shopify", { shop: 42 }, {}), { ok: false, error: STORE_INVALID });
  assert.deepEqual(parseStoreConnect("shopify", { shop: { a: 1 } }, {}), { ok: false, error: STORE_INVALID });
  assert.deepEqual(parseStoreConnect("shopify", "shop", {}), { ok: false, error: STORE_INVALID });
  assert.deepEqual(parseStoreConnect("shopify", ["x"], {}), { ok: false, error: STORE_INVALID });
  assert.deepEqual(parseStoreConnect("shopify", { accessToken: "a".repeat(MAX_CREDENTIAL_LENGTH + 1) }, {}), { ok: false, error: STORE_INVALID });
});

test("parseStoreConnect defaults to sandbox and save off for odd options", () => {
  const r = parseStoreConnect("custom", undefined, { mode: "LIVE", save: "yes" });
  assert.deepEqual(r, { ok: true, platform: "custom", creds: {}, mode: "sandbox", save: false });
});

test("isStoreId accepts UUIDs only", () => {
  assert.equal(isStoreId("22222222-2222-4222-8222-222222222222"), true);
  for (const v of ["", "1", "abc", "22222222-2222-4222-8222-22222222222Z", 5, null, { id: 1 }]) assert.equal(isStoreId(v), false);
});

test("connectStore with an unknown platform returns an error instead of crashing", async () => {
  // @ts-expect-error untrusted caller input
  const r = await actions.connectStore("constructor", {}, { mode: "live" });
  assert.deepEqual(r, { ok: false, error: STORE_INVALID, code: "invalid" });
  assert.deepEqual(outbound, []);
});

test("resync and delete refuse malformed store ids before the database", async () => {
  assert.deepEqual(await actions.resyncStore("1 or 1=1"), { ok: false, error: STORE_ID_INVALID, code: "notFound" });
  // @ts-expect-error untrusted caller input
  assert.deepEqual(await actions.deleteStore({ id: 1 }), { ok: false, error: STORE_ID_INVALID, code: "notFound" });
  assert.deepEqual(outbound, []);
});

test("sandbox connect still works for every listed platform", async () => {
  for (const p of ["shopify", "woocommerce", "bigcommerce", "magento", "custom"] as const) {
    const r = await actions.connectStore(p, {}, { mode: "sandbox" });
    assert.equal(r.ok, true, p);
  }
  assert.deepEqual(outbound, []);
});
