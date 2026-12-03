import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { OrgContext } from "../lib/auth";

// Saved creatives can be archived so the studio list stays useful. Env values are placeholders, the session lookup and database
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
  for (const m of ["select", "eq", "neq", "update"]) {
    chain[m] = (...args: unknown[]) => { calls.push(`${m}:${JSON.stringify(args)}`); return chain; };
  }
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { db: { from: (table: string) => { calls.push(`from:${table}`); return chain; } }, calls };
}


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

test("archiveCreative updates only the org's row that is not archived yet and throws on a database error", async () => {
  const f = fakeDb({ data: [{ id: CR }], error: null });
  assert.equal(await lib.archiveCreative(f.db, ORG, CR), true);
  assert.ok(f.calls.includes("from:creatives"));
  assert.ok(f.calls.includes(`update:${JSON.stringify([{ status: "archived" }])}`));
  assert.ok(f.calls.includes(`eq:${JSON.stringify(["id", CR])}`));
  assert.ok(f.calls.includes(`eq:${JSON.stringify(["org_id", ORG])}`));
  assert.ok(f.calls.includes(`neq:${JSON.stringify(["status", "archived"])}`));
  assert.equal(await lib.archiveCreative(fakeDb({ data: [], error: null }).db, ORG, CR), false);
  await assert.rejects(lib.archiveCreative(fakeDb({ data: null, error: { message: "boom" } }).db, ORG, CR), /creatives/);
});

test("an editor archives a saved creative", async () => {
  for (const role of ["owner", "admin", "editor"] as const) {
    as(role);
    lib.setCreativesDbForTests(fakeDb({ data: [{ id: CR }], error: null }).db);
    assert.deepEqual(await actions.archiveCreativeAction(CR), { ok: true });
  }
  assert.deepEqual(outbound, []);
});

test("archiving is refused for viewers, analysts and signed out visitors, before any query", async () => {
  for (const role of ["viewer", "analyst", null] as const) {
    as(role);
    const f = fakeDb({ data: [{ id: CR }], error: null });
    lib.setCreativesDbForTests(f.db);
    assert.deepEqual(await actions.archiveCreativeAction(CR), { ok: false, code: role ? "role" : "signed_out" });
    assert.deepEqual(f.calls, []);
  }
});

test("archiving rejects a bad id before any query and reports missing rows and database errors", async () => {
  as("editor");
  const f = fakeDb({ data: [{ id: CR }], error: null });
  lib.setCreativesDbForTests(f.db);
  for (const bad of [null, 1, "", "not-a-uuid", `${CR}' or 1=1`, { id: CR }]) {
    assert.deepEqual(await actions.archiveCreativeAction(bad), { ok: false, code: "invalid" });
  }
  assert.deepEqual(f.calls, []);
  lib.setCreativesDbForTests(fakeDb({ data: [], error: null }).db);
  assert.deepEqual(await actions.archiveCreativeAction(CR), { ok: false, code: "not_found" });
  lib.setCreativesDbForTests(fakeDb({ data: null, error: { message: "down" } }).db);
  const restore = quiet();
  try { assert.deepEqual(await actions.archiveCreativeAction(CR), { ok: false, code: "db" }); } finally { restore(); }
});

test("archive messages exist in every locale without dash characters", () => {
  for (const key of ["creative.archive", "creative.archiveFailed", "creative.archiveRole"]) {
    for (const l of i18n.LOCALES) {
      const msg = i18n.t(l, key);
      assert.ok(msg && msg !== key, `${key} ${l}`);
      assert.doesNotMatch(msg, /[\u2010-\u2015\u002D]/, `${key} ${l}`);
    }
  }
});

test("the saved list has an archive button wired to the action with error messages", () => {
  const client = readFileSync(new URL("../components/creative/CreativeClient.tsx", import.meta.url), "utf8");
  assert.match(client, /archiveCreativeAction\(id\)/);
  assert.match(client, /creative\.archiveRole/);
  assert.match(client, /creative\.archiveFailed/);
  assert.match(client, /onArchive\(s\.id\)/);
});
