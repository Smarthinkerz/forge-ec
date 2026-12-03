import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { OrgContext } from "../lib/auth";

// The creative studio saves generated creatives to the org's creatives table
// and lists them. Env values are placeholders, the session lookup and database
// client are in memory fakes, and global fetch is stubbed, so nothing leaves
// the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const savedEnv: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

let lib: typeof import("../lib/creatives/saved");
let actions: typeof import("../app/(app)/creative/actions");
let setOrg: (r?: () => Promise<OrgContext | null>) => void;
let i18n: typeof import("../lib/i18n");

const ORG = "11111111-1111-4111-8111-111111111111";
const CR = "33333333-3333-4333-8333-333333333333";
const as = (role: OrgContext["role"] | null) =>
  setOrg(async () => (role ? { orgId: ORG, orgName: "Acme", role } : null));

type Result = { data: unknown; error: { message: string } | null };
function fakeDb(result: Result) {
  const calls: string[] = [];
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "neq", "order", "limit", "insert", "single"]) {
    chain[m] = (...args: unknown[]) => { calls.push(`${m}:${JSON.stringify(args)}`); return chain; };
  }
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { db: { from: (table: string) => { calls.push(`from:${table}`); return chain; } }, calls };
}

const row = {
  id: CR, type: "carousel", headline: "Warm all winter", body: "Soft merino knit.",
  asset_url: null, status: "draft", created_at: "2026-12-03T10:00:00Z",
};
const input = { headline: "Warm all winter", body: "Soft merino knit.", format: "carousel", assetUrl: null };

before(async () => {
  for (const k of ENV) savedEnv[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  globalThis.fetch = (async (req: string | URL | Request) => {
    outbound.push(String(req instanceof Request ? req.url : req));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  lib = await import("../lib/creatives/saved");
  actions = await import("../app/(app)/creative/actions");
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  i18n = await import("../lib/i18n");
});

after(() => {
  setOrg();
  lib.setCreativesDbForTests();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (savedEnv[k] === undefined) delete process.env[k]; else process.env[k] = savedEnv[k]; }
});

beforeEach(() => { outbound = []; lib.setCreativesDbForTests(); });

const quiet = () => { const orig = console.error; console.error = () => {}; return () => { console.error = orig; }; };

test("fetchSavedCreatives scopes to the org, skips archived, newest first, and throws on a database error", async () => {
  const ok = fakeDb({ data: [row], error: null });
  assert.equal((await lib.fetchSavedCreatives(ok.db, ORG)).length, 1);
  assert.ok(ok.calls.includes("from:creatives"));
  assert.ok(ok.calls.includes(`eq:${JSON.stringify(["org_id", ORG])}`));
  assert.ok(ok.calls.includes(`neq:${JSON.stringify(["status", "archived"])}`));
  assert.ok(ok.calls.includes(`order:${JSON.stringify(["created_at", { ascending: false }])}`));
  assert.ok(ok.calls.includes(`limit:${JSON.stringify([lib.CREATIVES_LIMIT])}`));
  await assert.rejects(lib.fetchSavedCreatives(fakeDb({ data: null, error: { message: "boom" } }).db, ORG), /creatives/);
});

test("a saved row maps to the screen view and drops non https image URLs", () => {
  assert.deepEqual(lib.toSavedCreative(row), {
    id: CR, format: "carousel", headline: "Warm all winter", body: "Soft merino knit.",
    assetUrl: null, status: "draft", createdAt: "2026-12-03T10:00:00Z",
  });
  const odd = lib.toSavedCreative({ ...row, type: "hologram", status: "weird", headline: null, body: null, asset_url: "javascript:alert(1)" });
  assert.equal(odd.format, "static");
  assert.equal(odd.status, "draft");
  assert.equal(odd.headline, "");
  assert.equal(odd.assetUrl, null);
  assert.equal(lib.toSavedCreative({ ...row, asset_url: "https://cdn.example.com/a.png" }).assetUrl, "https://cdn.example.com/a.png");
});

test("getSavedCreatives returns the signed in org's creatives with saving enabled", async () => {
  as("viewer");
  lib.setCreativesDbForTests(fakeDb({ data: [row], error: null }).db);
  const r = await lib.getSavedCreatives();
  assert.equal(r.failed, false);
  assert.equal(r.enabled, true);
  assert.deepEqual(r.creatives.map((c) => c.headline), ["Warm all winter"]);
  assert.deepEqual(outbound, []);
});

test("signed out visitors get no list and no save button, without a database query", async () => {
  as(null);
  const f = fakeDb({ data: [row], error: null });
  lib.setCreativesDbForTests(f.db);
  assert.deepEqual(await lib.getSavedCreatives(), { creatives: [], failed: false, enabled: false });
  assert.deepEqual(f.calls, []);
});

test("a database error is reported as failed, never as an empty list", async () => {
  as("owner");
  lib.setCreativesDbForTests(fakeDb({ data: null, error: { message: "down" } }).db);
  const restore = quiet();
  try {
    assert.deepEqual(await lib.getSavedCreatives(), { creatives: [], failed: true, enabled: true });
  } finally { restore(); }
});

test("an editor saves a draft creative on the org's row", async () => {
  as("editor");
  const f = fakeDb({ data: row, error: null });
  lib.setCreativesDbForTests(f.db);
  const r = await actions.saveCreativeAction(input);
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.creative.id, CR);
  assert.ok(f.calls.includes("from:creatives"));
  assert.ok(f.calls.includes(`insert:${JSON.stringify([{
    org_id: ORG, type: "carousel", headline: "Warm all winter", body: "Soft merino knit.", asset_url: null, status: "draft",
  }])}`));
  assert.deepEqual(outbound, []);
});

test("saving is refused for viewers, analysts and signed out visitors, before any query", async () => {
  for (const role of ["viewer", "analyst", null] as const) {
    as(role);
    const f = fakeDb({ data: row, error: null });
    lib.setCreativesDbForTests(f.db);
    assert.deepEqual(await actions.saveCreativeAction(input), { ok: false, code: role ? "role" : "signed_out" });
    assert.deepEqual(f.calls, []);
  }
});

test("saving rejects bad input before any query and reports database errors", async () => {
  as("admin");
  const f = fakeDb({ data: row, error: null });
  lib.setCreativesDbForTests(f.db);
  for (const bad of [
    null, "x", { ...input, headline: "" }, { ...input, headline: "h".repeat(201) },
    { ...input, body: "b".repeat(2001) }, { ...input, format: "hologram" },
    { ...input, assetUrl: "http://cdn.example.com/a.png" }, { ...input, assetUrl: "javascript:alert(1)" },
  ]) {
    assert.deepEqual(await actions.saveCreativeAction(bad), { ok: false, code: "invalid" });
  }
  assert.deepEqual(f.calls, []);
  lib.setCreativesDbForTests(fakeDb({ data: null, error: { message: "down" } }).db);
  assert.deepEqual(await actions.saveCreativeAction(input), { ok: false, code: "db" });
});

test("new messages exist in every locale without dash characters", () => {
  const keys = [
    "creative.save", "creative.savedBadge", "creative.savedTitle", "creative.savedNote", "creative.savedEmpty",
    "creative.loadFailed", "creative.saveFailed", "creative.saveRole", "creative.saveSignedOut",
    "creative.status.draft", "creative.status.testing", "creative.status.live", "creative.status.archived",
  ];
  for (const key of keys) {
    for (const l of i18n.LOCALES) {
      const msg = i18n.t(l, key);
      assert.ok(msg && msg !== key, `${key} ${l}`);
      assert.doesNotMatch(msg, /[‐-―-]/, `${key} ${l}`);
    }
  }
});

test("the studio page loads saved creatives and the screen saves and shows errors", () => {
  const page = readFileSync(new URL("../app/(app)/creative/page.tsx", import.meta.url), "utf8");
  assert.match(page, /getSavedCreatives\(\)/);
  assert.match(page, /canSave=\{saved\.enabled\}/);
  assert.match(page, /loadFailed=\{saved\.failed\}/);
  const src = readFileSync(new URL("../components/creative/CreativeClient.tsx", import.meta.url), "utf8");
  assert.match(src, /saveCreativeAction\(/);
  assert.match(src, /role="alert"[^>]*>\{t\("creative\.loadFailed"\)\}/);
  assert.match(src, /role="alert"[^>]*>\{t\(SAVE_ERROR_KEY\[saveError\]\)\}/);
  assert.doesNotMatch(src, /dangerouslySetInnerHTML=\{\{ __html: s\./);
});
