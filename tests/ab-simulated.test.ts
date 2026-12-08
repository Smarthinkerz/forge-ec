import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runABTest } from "../lib/creative/abtest";
import { t, LOCALES } from "../lib/i18n";
import type { ABVariant } from "../lib/creative/types";

const base = { copy: { headline: "Soft merino", body: "Warm and light.", cta: "Shop now" } };
const strong: ABVariant = { ...base, id: "A", label: "Variant A", prediction: { score: 90, predictedCtr: 0.05, reasoning: [] } };
const weak: ABVariant = { ...base, id: "B", label: "Variant B", prediction: { score: 20, predictedCtr: 0.01, reasoning: [] } };

test("A/B result is marked simulated and gives no plain English scale order", () => {
  const r = runABTest([strong, weak]);
  assert.equal(r.simulated, true);
  assert.equal(r.recommendationKey, "creative.abRecScale");
  assert.ok(!("recommendation" in r), "no hard coded English recommendation");
});

test("near equal variants get the within noise recommendation", () => {
  const r = runABTest([strong, { ...strong, id: "C", label: "Variant C" }]);
  assert.equal(r.confidence, "low");
  assert.equal(r.recommendationKey, "creative.abRecNoise");
});

test("simulation copy exists in every locale, asks for a live test, and has no dashes", () => {
  for (const loc of LOCALES) {
    for (const key of ["creative.abResults", "creative.abSimNote", "creative.abRecScale", "creative.abRecNoise", "creative.runAb"]) {
      const v = t(loc, key);
      assert.notEqual(v, key, `${loc} ${key} missing`);
      assert.ok(!/[‐-―-]/.test(v), `${loc} ${key} has a dash`);
      if (loc !== "en") assert.notEqual(v, t("en", key), `${loc} ${key} not translated`);
    }
  }
  assert.match(t("en", "creative.abResults"), /simulated/i);
  assert.match(t("en", "creative.abSimNote"), /no ads were shown/i);
  assert.match(t("en", "creative.abRecScale"), /live test/i);
  assert.doesNotMatch(t("en", "creative.abRecScale"), /pause the others/i);
});

test("A/B panel shows the simulation note and translates the recommendation", () => {
  const src = readFileSync("components/creative/CreativeClient.tsx", "utf8");
  assert.match(src, /t\("creative\.abSimNote"\)/);
  assert.match(src, /t\(ab\.recommendationKey\)/);
  assert.doesNotMatch(src, /ab\.recommendation\}/);
});
