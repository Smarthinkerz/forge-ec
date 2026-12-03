import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { OrgContext } from "../lib/auth";

// The creative studio offers the org's own synced products and falls back to
// labeled samples only when there is no catalog to use. Env values are
// placeholders, the session lookup and database client are in memory fakes,
// and global fetch is stubbed, so nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const savedEnv: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

let lib: typeof import("../lib/creatives/products");
let setOrg: (r?: () => Promise<OrgContext | null>) => void;
let i18n: typeof import("../lib/i18n");

const ORG = "11111111-1111-4111-8111-111111111111";
const as = (role: OrgContext["role"] | null) =>
  setOrg(async () => (role ? { orgId: ORG, orgName: "Acme", role } : null));

type Result = { data: unknown; error: { message: string } | null };
function fakeDb(result: Result) {
  const calls: string[] = [];
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit"]) {
    chain[m] = (...args: unknown[]) => { calls.push(`${m}:${JSON.stringify(args)}`); return chain; };
  }
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { db: { from: (table: string) => { calls.push(`from:${table}`); return chain; } }, calls };
}

const rows = [
  { title: "Frankincense Hojari Resin", price: 12.5, currency: "OMR" },
  { title: "Silver Khanjar Pendant", price: "89", currency: "usd" },
  { title: "Frankincense Hojari Resin", price: 12.5, currency: "OMR" },
  { title: "   ", price: 5, currency: "USD" },
  { title: "Gift Card", price: null, currency: null },
];

before(async () => {
  for (const k of ENV) savedEnv[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  globalThis.fetch = (async (req: string | URL | Request) => {
    outbound.push(String(req instanceof Request ? req.url : req));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  lib = await import("../lib/creatives/products");
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  i18n = await import("../lib/i18n");
});

after(() => {
  setOrg();
  lib.setStudioProductsDbForTests();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (savedEnv[k] === undefined) delete process.env[k]; else process.env[k] = savedEnv[k]; }
});

beforeEach(() => { outbound = []; lib.setStudioProductsDbForTests(); });

const quiet = () => { const orig = console.error; console.error = () => {}; return () => { console.error = orig; }; };

test("fetchStudioProducts scopes to the org, newest first, limited, and throws on a database error", async () => {
  const ok = fakeDb({ data: rows, error: null });
  await lib.fetchStudioProducts(ok.db, ORG);
  assert.ok(ok.calls.includes("from:products"));
  assert.ok(ok.calls.includes(`eq:${JSON.stringify(["org_id", ORG])}`));
  assert.ok(ok.calls.includes(`order:${JSON.stringify(["updated_at", { ascending: false }])}`));
  assert.ok(ok.calls.includes(`limit:${JSON.stringify([lib.STUDIO_PRODUCTS_LIMIT])}`));
  await assert.rejects(lib.fetchStudioProducts(fakeDb({ data: null, error: { message: "boom" } }).db, ORG), /products/);
});

test("product rows map to titles with a formatted price, skipping blanks and duplicates", async () => {
  const out = await lib.fetchStudioProducts(fakeDb({ data: rows, error: null }).db, ORG);
  assert.deepEqual(out.map((p) => p.title), ["Frankincense Hojari Resin", "Silver Khanjar Pendant", "Gift Card"]);
  assert.match(out[0].price, /OMR/);
  assert.equal(out[1].price, "$89.00");
  assert.equal(out[2].price, "");
  assert.equal(lib.formatPrice(-1, "USD"), "");
  assert.equal(lib.formatPrice("abc", "USD"), "");
  assert.equal(lib.formatPrice(10, "not a code"), "$10.00");
});

test("a signed in org with products gets its own catalog, not samples", async () => {
  as("viewer");
  lib.setStudioProductsDbForTests(fakeDb({ data: rows, error: null }).db);
  const r = await lib.getStudioProducts();
  assert.equal(r.sample, false);
  assert.equal(r.failed, false);
  assert.equal(r.products[0].title, "Frankincense Hojari Resin");
  assert.deepEqual(outbound, []);
});

test("an org with no products gets the labeled samples", async () => {
  as("owner");
  lib.setStudioProductsDbForTests(fakeDb({ data: [], error: null }).db);
  assert.deepEqual(await lib.getStudioProducts(), { products: lib.SAMPLE_PRODUCTS, sample: true, failed: false });
});

test("signed out visitors get samples without a database query", async () => {
  as(null);
  const f = fakeDb({ data: rows, error: null });
  lib.setStudioProductsDbForTests(f.db);
  assert.deepEqual(await lib.getStudioProducts(), { products: lib.SAMPLE_PRODUCTS, sample: true, failed: false });
  assert.deepEqual(f.calls, []);
});

test("a database error is reported as failed while samples stay usable", async () => {
  as("owner");
  lib.setStudioProductsDbForTests(fakeDb({ data: null, error: { message: "down" } }).db);
  const restore = quiet();
  try {
    assert.deepEqual(await lib.getStudioProducts(), { products: lib.SAMPLE_PRODUCTS, sample: true, failed: true });
  } finally { restore(); }
});

test("the studio uses the loaded products, labels samples, and imports no server code", () => {
  const client = readFileSync("components/creative/CreativeClient.tsx", "utf8");
  assert.ok(!/const PRODUCTS\s*=/.test(client), "no hardcoded product list in the client");
  assert.ok(client.includes("products[pi]"));
  assert.ok(client.includes('t("creative.sampleProducts")'));
  assert.ok(client.includes('t("creative.productsFailed")'));
  assert.ok(!client.includes('"@/lib/creatives/products"'), "client must not import the server loader");
  const samples = readFileSync("lib/creatives/sample-products.ts", "utf8");
  assert.ok(!/^import /m.test(samples), "sample module stays dependency free for the client");
  const page = readFileSync("app/(app)/creative/page.tsx", "utf8");
  assert.ok(page.includes("getStudioProducts()"));
  for (const p of lib.SAMPLE_PRODUCTS) assert.ok(!/[-‐-―]/.test(p.title + p.description), p.title);
});

test("the new strings exist in en, ar and ja", () => {
  for (const loc of ["en", "ar", "ja"] as const) {
    for (const k of ["creative.sampleProducts", "creative.productsFailed"]) {
      const v = i18n.t(loc, k);
      assert.ok(v && v !== k, `${loc} ${k}`);
    }
  }
});
