import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { OrgContext } from "../lib/auth";

// Settings actions when the database write fails. Env values are placeholders
// and global fetch is stubbed to fail, so every Supabase call returns an error
// and nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

let settings: typeof import("../app/(app)/settings/actions");
let validation: typeof import("../lib/validation/actions");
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
  settings = await import("../app/(app)/settings/actions");
  validation = await import("../lib/validation/actions");
  ({ setOrgResolverForTests: setOrg } = await import("../lib/authz"));
  setOrg(async () => ({ orgId: "11111111-1111-4111-8111-111111111111", orgName: "Acme", role: "owner" }));
});

after(() => {
  setOrg();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; });

test("an API key that could not be stored is not handed out", async () => {
  const r = await settings.generateKeyAction("ci");
  assert.equal(r.key, "");
  assert.equal(r.persisted, false);
  assert.equal(r.error, validation.KEY_SAVE_FAILED);
  assert.equal(r.code, "keySaveFailed");
  // The only request went to the placeholder host, which the stub refused.
  assert.ok(outbound.length > 0);
  assert.ok(outbound.every((u) => u.startsWith("https://placeholder.invalid/")));
});

test("a branding update that fails is reported, not shown as sandbox", async () => {
  const r = await settings.saveBrandingAction("Acme", "#ff6b2c");
  assert.deepEqual(r, { ok: false, error: validation.BRANDING_SAVE_FAILED, code: "brandingSaveFailed" });
  assert.ok(outbound.every((u) => u.startsWith("https://placeholder.invalid/")));
});

test("new error copy has no dash characters", () => {
  for (const s of [validation.KEY_SAVE_FAILED, validation.BRANDING_SAVE_FAILED]) {
    assert.equal(/[‐-―-]/.test(s), false, s);
  }
});
