import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sustainabilityScore, TIP_TEXT, type SustainabilityTip } from "../lib/sustainability";
import { t } from "../lib/i18n";

test("tips come with stable ids and matching English text for the API", () => {
  const s = sustainabilityScore({ channel: "tiktok", impressions: 2_000_000, conversions: 10 });
  assert.deepEqual(s.tips, ["shift_channel", "tighten_targeting", "schedule_clean_hours"]);
  assert.deepEqual(s.suggestions, s.tips.map((k) => TIP_TEXT[k]));
  const low = sustainabilityScore({ channel: "google", impressions: 10_000, conversions: 100 });
  assert.deepEqual(low.tips, ["schedule_clean_hours"]);
});

test("no tip tells users to enable a setting that does not exist", () => {
  for (const text of Object.values(TIP_TEXT)) assert.doesNotMatch(text, /enable/i);
});

test("every tip and the no data note are translated without dashes", () => {
  const keys = [...(Object.keys(TIP_TEXT) as SustainabilityTip[]).map((k) => `sus.tip.${k}`), "dash.sustainabilityNoData"];
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const k of keys) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k}`);
      assert.doesNotMatch(v, /[–—]/);
    }
  }
  for (const k of Object.keys(TIP_TEXT) as SustainabilityTip[]) assert.equal(t("en", `sus.tip.${k}`), TIP_TEXT[k]);
});

test("dashboard shows the translated tip and no rating without impressions", () => {
  const src = readFileSync(new URL("../app/(app)/dashboard/page.tsx", import.meta.url), "utf8");
  assert.match(src, /sus\.tip\.\$\{sus\.tips\[0\]\}/);
  assert.doesNotMatch(src, /sus\.suggestions/);
  assert.match(src, /impressions > 0/);
  assert.match(src, /dash\.sustainabilityNoData/);
});
