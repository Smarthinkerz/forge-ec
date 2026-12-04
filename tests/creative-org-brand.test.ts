import { test } from "node:test";
import assert from "node:assert/strict";
import { brandFromBranding, getCreativeBrand, type CreativeBrandDeps } from "../lib/creative/org-brand";
import { DEFAULT_BRAND } from "../lib/creative/brand";
import { DEFAULT_ACCENT } from "../lib/settings/branding";
import { bannerSVG } from "../lib/creative/svg";

// In memory stand ins for the org lookup and the supabase-js query builder.
// No network and no real database.
const ORG = { orgId: "11111111-1111-4111-8111-111111111111", orgName: "Muscat Goods LLC", role: "editor" as const };

function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const calls: string[] = [];
  const chain: Record<string, unknown> = {
    select: (c: string) => { calls.push(`select:${c}`); return chain; },
    eq: (k: string, v: string) => { calls.push(`eq:${k}=${v}`); return chain; },
    maybeSingle: async () => result,
  };
  return { db: { from: (t: string) => { calls.push(`from:${t}`); return chain; } }, calls };
}

function deps(over: Partial<CreativeBrandDeps>): CreativeBrandDeps {
  return {
    configured: () => true,
    org: async () => ORG,
    db: async () => { throw new Error("db not expected"); },
    ...over,
  };
}

test("saved branding only replaces the name and accent", () => {
  const b = brandFromBranding({ brandName: "Muscat Goods", brandAccent: "#123abc" });
  assert.equal(b.name, "Muscat Goods");
  assert.equal(b.accentColor, "#123abc");
  assert.equal(b.tone, DEFAULT_BRAND.tone);
  assert.deepEqual(b.bannedWords, DEFAULT_BRAND.bannedWords);
  assert.equal(b.maxHeadlineLen, DEFAULT_BRAND.maxHeadlineLen);
});

test("demo mode (no database) uses the sample brand and never looks up an org", async () => {
  const b = await getCreativeBrand(deps({ configured: () => false, org: async () => { throw new Error("no"); } }));
  assert.deepEqual(b, DEFAULT_BRAND);
});

test("signed out uses the sample brand without a query", async () => {
  assert.deepEqual(await getCreativeBrand(deps({ org: async () => null })), DEFAULT_BRAND);
});

test("a signed in org gets its saved branding, read for that org only", async () => {
  const { db, calls } = fakeDb({ data: { brand_name: "Muscat Goods", brand_accent: "#123abc" }, error: null });
  const b = await getCreativeBrand(deps({ db: async () => db }));
  assert.equal(b.name, "Muscat Goods");
  assert.equal(b.accentColor, "#123abc");
  assert.ok(calls.includes("from:organizations"));
  assert.ok(calls.includes(`eq:id=${ORG.orgId}`));
});

test("nothing saved yet uses the org name and default accent", async () => {
  const b = await getCreativeBrand(deps({ db: async () => fakeDb({ data: null, error: null }).db }));
  assert.equal(b.name, ORG.orgName);
  assert.equal(b.accentColor, DEFAULT_ACCENT);
});

test("a read failure still generates, with the org name and default accent", async () => {
  const b = await getCreativeBrand(deps({ db: async () => fakeDb({ data: null, error: { message: "down" } }).db }));
  assert.equal(b.name, ORG.orgName);
  assert.equal(b.accentColor, DEFAULT_ACCENT);
});

test("the org brand name and accent appear in the banner, escaped", () => {
  const brand = brandFromBranding({ brandName: "A&B <Shop>", brandAccent: "#123abc" });
  const svg = bannerSVG({ brand, copy: { headline: "H", body: "B", cta: "Shop now" }, productTitle: "P" });
  assert.ok(svg.includes("A&amp;B &lt;SHOP&gt;"));
  assert.ok(svg.includes("#123abc"));
  assert.ok(!svg.includes("<Shop>"));
});
