import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t, LOCALES } from "@/lib/i18n";
import { siteTitle, BRAND } from "@/lib/i18n/meta";

// Browser tab titles were English in Arabic and Japanese ("Dashboard · ForgeEC").
// Screen readers announce the title on every page load, so it follows the
// viewer's language now.

const pages: Record<string, string> = {
  "app/(auth)/login/page.tsx": "landing.signIn",
  "app/(auth)/forgot-password/page.tsx": "meta.resetPassword",
  "app/(auth)/reset-password/page.tsx": "meta.newPassword",
  "app/(app)/dashboard/page.tsx": "nav.dashboard",
  "app/(app)/stores/page.tsx": "nav.stores",
  "app/(app)/campaigns/page.tsx": "nav.campaigns",
  "app/(app)/creative/page.tsx": "meta.creative",
  "app/(app)/analytics/page.tsx": "nav.analytics",
  "app/(app)/agents/page.tsx": "nav.agents",
  "app/(app)/orchestration/page.tsx": "nav.orchestration",
  "app/(app)/settings/page.tsx": "nav.settings",
};

test("every auth and app page builds its title from a translated key", () => {
  for (const [file, key] of Object.entries(pages)) {
    const src = readFileSync(file, "utf8");
    assert.ok(!/export const metadata = \{ title: "/.test(src), `${file}: hard coded English title`);
    assert.ok(src.includes(`export const generateMetadata = () => pageMetadata("${key}");`), file);
  }
});

test("each title key exists and differs from English in Arabic and Japanese", () => {
  for (const key of Object.values(pages)) {
    for (const locale of LOCALES) assert.notEqual(t(locale, key), key, `${locale} ${key} missing`);
    assert.notEqual(t("ar", key), t("en", key), `ar ${key}`);
    assert.notEqual(t("ja", key), t("en", key), `ja ${key}`);
  }
});

test("English titles are unchanged", () => {
  assert.equal(t("en", "meta.creative"), "Creative Studio");
  assert.equal(t("en", "meta.resetPassword"), "Reset password");
  assert.equal(t("en", "meta.newPassword"), "Choose a new password");
  assert.equal(siteTitle(t("en", "marketing.tagline")), "ForgeEC: The autonomous growth OS for global commerce");
});

test("site title drops the tagline's final stop in every language", () => {
  assert.equal(BRAND, "ForgeEC");
  assert.equal(siteTitle(t("ja", "marketing.tagline")), "ForgeEC: グローバルコマースのための自律型グロースOS");
  assert.ok(!siteTitle(t("ar", "marketing.tagline")).endsWith("."));
  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.match(layout, /export async function generateMetadata\(\)/);
  assert.match(layout, /siteTitle\(t\(locale, "marketing\.tagline"\)\)/);
});
