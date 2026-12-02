import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { OrgContext } from "../lib/auth";
import type { CampaignDraft } from "../lib/channels/types";

// Settings and campaign server actions with a database configured. Env values
// are placeholders, the session lookup is replaced and global fetch is
// stubbed, so nothing leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

let settings: typeof import("../app/(app)/settings/actions");
let campaigns: typeof import("../app/(app)/campaigns/actions");
let validation: typeof import("../lib/validation/actions");
let setOrg: (r?: () => Promise<OrgContext | null>) => void;
let DENY_ROLE: string;

const as = (role: OrgContext["role"] | null) =>
  setOrg(async () => (role ? { orgId: "11111111-1111-4111-8111-111111111111", orgName: "Acme", role } : null));

const draft: CampaignDraft = {
  name: "Winter sale",
  channel: "meta",
  objective: "conversions",
  budgetDaily: 50,
  currency: "USD",
  audience: "Returning buyers",
};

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
  campaigns = await import("../app/(app)/campaigns/actions");
  validation = await import("../lib/validation/actions");
  ({ setOrgResolverForTests: setOrg, DENY_ROLE } = await import("../lib/authz"));
});

after(() => {
  setOrg();
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { outbound = []; });

for (const role of ["viewer", "analyst", "editor"] as const) {
  test(`API key creation is refused for a ${role}`, async () => {
    as(role);
    const r = await settings.generateKeyAction("ci");
    assert.equal(r.key, "");
    assert.equal(r.persisted, false);
    assert.equal(r.error, DENY_ROLE);
    assert.deepEqual(outbound, []);
  });

  test(`branding update is refused for a ${role}`, async () => {
    as(role);
    const r = await settings.saveBrandingAction("Acme", "#ff6b2c");
    assert.deepEqual(r, { ok: false, error: DENY_ROLE, code: "role" });
    assert.deepEqual(outbound, []);
  });
}

test("signed out visitors get a sandbox key that is never stored", async () => {
  as(null);
  const r = await settings.generateKeyAction("demo");
  assert.ok(r.key.startsWith("fec_live_"));
  assert.equal(r.persisted, false);
  assert.deepEqual(outbound, []);
});

test("branding rejects an accent that is not a hex color before any write", async () => {
  as("owner");
  for (const accent of ["red; background:url(x)", "#fff", "", "#12345g"]) {
    const r = await settings.saveBrandingAction("Acme", accent);
    assert.deepEqual(r, { ok: false, error: validation.BRANDING_INVALID, code: "brandingInvalid" });
  }
  const blank = await settings.saveBrandingAction("   ", "#ff6b2c");
  assert.deepEqual(blank, { ok: false, error: validation.BRANDING_INVALID, code: "brandingInvalid" });
  assert.deepEqual(outbound, []);
});

for (const role of [null, "viewer", "analyst"] as const) {
  test(`campaign launch by ${role ?? "a signed out visitor"} runs in the sandbox and is not saved`, async () => {
    as(role);
    const r = await campaigns.launchCampaignAction(draft);
    assert.equal(r.persisted, false);
    assert.equal(r.status, "active");
    assert.deepEqual(outbound, []);
  });
}

test("campaign launch rejects tampered drafts before launching", async () => {
  as("owner");
  const bad: unknown[] = [
    { ...draft, budgetDaily: 0 },
    { ...draft, budgetDaily: -5 },
    { ...draft, budgetDaily: Number.POSITIVE_INFINITY },
    { ...draft, budgetDaily: validation.MAX_DAILY_BUDGET + 1 },
    { ...draft, channel: "myspace" },
    { ...draft, objective: "anything" },
    { ...draft, currency: "usd; drop" },
    { ...draft, name: "   " },
  ];
  for (const d of bad) {
    await assert.rejects(campaigns.launchCampaignAction(d as CampaignDraft));
  }
  assert.deepEqual(outbound, []);
});

test("campaign draft parsing trims and clips long text", () => {
  const r = validation.parseCampaignDraft({ ...draft, name: `  ${"x".repeat(300)}  `, audience: "a".repeat(900) });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.draft.name.length, 120);
    assert.equal(r.draft.audience.length, 500);
  }
});

test("API key names are trimmed, clipped and defaulted", () => {
  assert.equal(validation.parseKeyName("  ci  "), "ci");
  assert.equal(validation.parseKeyName(""), "API key");
  assert.equal(validation.parseKeyName(42), "API key");
  assert.equal(validation.parseKeyName("k".repeat(200)).length, 80);
});
