import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadBranding, getBranding, DEFAULT_ACCENT } from "../lib/settings/branding";
import { t } from "../lib/i18n";
import { DEFAULT_BRAND } from "../lib/creative/brand";

// In memory stand in for the supabase-js query builder. No network.
function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const calls: string[] = [];
  const chain: Record<string, unknown> = {
    select: (c: string) => { calls.push(`select:${c}`); return chain; },
    eq: (k: string, v: string) => { calls.push(`eq:${k}=${v}`); return chain; },
    maybeSingle: async () => result,
  };
  return { db: { from: (table: string) => { calls.push(`from:${table}`); return chain; } }, calls };
}
const ORG = "11111111-1111-4111-8111-111111111111";

test("saved branding is read for the org and shown again", async () => {
  const { db, calls } = fakeDb({ data: { brand_name: "Muscat Goods", brand_accent: "#123abc" }, error: null });
  assert.deepEqual(await loadBranding(db, ORG, "Acme"), { brandName: "Muscat Goods", brandAccent: "#123abc" });
  assert.ok(calls.includes("from:organizations"));
  assert.ok(calls.includes(`eq:id=${ORG}`));
});

test("nothing saved yet uses the org name and the default accent", async () => {
  assert.deepEqual(await loadBranding(fakeDb({ data: { brand_name: "  ", brand_accent: null }, error: null }).db, ORG, "Acme"),
    { brandName: "Acme", brandAccent: DEFAULT_ACCENT });
  assert.deepEqual(await loadBranding(fakeDb({ data: null, error: null }).db, ORG, "Acme"),
    { brandName: "Acme", brandAccent: DEFAULT_ACCENT });
});

test("an invalid stored accent is never passed to the color input", async () => {
  const r = await loadBranding(fakeDb({ data: { brand_name: "X", brand_accent: "red;x" }, error: null }).db, ORG, "Acme");
  assert.equal(r.brandAccent, DEFAULT_ACCENT);
});

test("a database error is thrown, not hidden", async () => {
  await assert.rejects(loadBranding(fakeDb({ data: null, error: { message: "down" } }).db, ORG, "Acme"), /branding/);
});

test("demo mode keeps the sample brand", async () => {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return; // only meaningful without a database
  assert.deepEqual(await getBranding(), { brandName: DEFAULT_BRAND.name, brandAccent: DEFAULT_ACCENT, sample: true });
});

test("settings page passes saved branding to the form and shows a translated alert on failure", () => {
  const page = readFileSync(new URL("../app/(app)/settings/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<ApiBrandingClient branding=\{branding\} \/>/);
  const client = readFileSync(new URL("../components/settings/ApiBrandingClient.tsx", import.meta.url), "utf8");
  assert.match(client, /useState\(initial\.brandName\)/);
  assert.doesNotMatch(client, /useState\("Acme Growth"\)/);
  assert.match(client, /initial\.unavailable && <p role="alert"/);
  for (const locale of ["en", "ar", "ja"] as const) {
    assert.notEqual(t(locale, "settings.brandingLoadFailed"), "settings.brandingLoadFailed", locale);
  }
});

test("settings and the creative studio share one labeled sample brand", () => {
  assert.equal(DEFAULT_ACCENT, DEFAULT_BRAND.accentColor);
  const client = readFileSync(new URL("../components/settings/ApiBrandingClient.tsx", import.meta.url), "utf8");
  assert.match(client, /initial\.sample && <p/);
  const src = readFileSync(new URL("../lib/settings/branding.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /"Acme Growth"/);
  for (const locale of ["en", "ar", "ja"] as const) {
    const s = t(locale, "settings.sampleBrand");
    assert.notEqual(s, "settings.sampleBrand", locale);
    assert.doesNotMatch(s, /[\u2010-\u2015-]/, locale);
  }
});
