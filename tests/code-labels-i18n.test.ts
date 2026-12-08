import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t, codeLabel, LOCALES } from "../lib/i18n";
import { platformLabel } from "../lib/stores/fields";

// Channel, objective and store platform codes are shown with translated
// labels instead of raw codes; unknown codes (ingest accepts any channel)
// fall back to the code itself.
const CHANNELS = ["meta", "google", "tiktok", "pinterest", "amazon", "email", "sms", "organic", "direct", "referral"];
const OBJECTIVES = ["conversions", "traffic", "awareness", "catalog_sales"];

test("every channel and objective has a label in en, ar and ja, without dashes", () => {
  for (const l of LOCALES) {
    for (const k of [...CHANNELS.map((c) => `channel.${c}`), ...OBJECTIVES.map((o) => `objective.${o}`), "platform.custom"]) {
      const v = t(l, k);
      assert.notEqual(v, k, `${l} ${k}`);
      assert.doesNotMatch(v, /[-–—]/, `${l} ${k}`);
    }
  }
});

test("codeLabel translates known codes and falls back for unknown ones", () => {
  assert.equal(codeLabel((k) => t("ar", k), "channel", "meta"), "ميتا");
  assert.equal(codeLabel((k) => t("ja", k), "objective", "catalog_sales"), "カタログ販売");
  assert.equal(codeLabel((k) => t("en", k), "objective", "catalog_sales"), "Catalog sales");
  assert.equal(codeLabel((k) => t("ar", k), "channel", "podcast"), "podcast");
});

test("platformLabel: translated Custom store, product names kept, raw id last", () => {
  assert.equal(platformLabel((k) => t("ar", k), "custom"), "متجر مخصص");
  assert.equal(platformLabel((k) => t("ja", k), "custom"), "カスタムストア");
  assert.equal(platformLabel((k) => t("ar", k), "woocommerce"), "WooCommerce");
  assert.equal(platformLabel((k) => t("en", k), "unknown"), "unknown");
});

test("campaign, analytics, dashboard and store screens no longer print raw codes", () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  const camp = read("components/campaigns/CampaignsClient.tsx");
  assert.doesNotMatch(camp, />\{draft\.channel\} · \{draft\.objective\}/);
  assert.doesNotMatch(camp, />\{c\.draft\.channel\}</);
  assert.doesNotMatch(read("components/analytics/AnalyticsClient.tsx"), />\{c\.channel\}</);
  assert.doesNotMatch(read("app/(app)/dashboard/page.tsx"), />\{c\.channel\}</);
  const stores = read("components/stores/StoresClient.tsx");
  assert.doesNotMatch(stores, />\{s\.platform\}</);
  assert.doesNotMatch(stores, />\{p\.label\}</);
});
