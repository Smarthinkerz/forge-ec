import { test } from "node:test";
import assert from "node:assert/strict";
import { ltvInputs, predictLTV, EXAMPLE_LTV_INPUT } from "../lib/analytics-engine/forecast";
import { t } from "../lib/i18n";

// The LTV card uses the org's own average order value when it has order data,
// and keeps the other inputs labeled as example assumptions.

test("real channel totals give the average order value", () => {
  const r = ltvInputs([{ revenue: 1000, conversions: 8 }, { revenue: 500, conversions: 4 }], true);
  assert.equal(r.aovFromData, true);
  assert.equal(r.input.aov, 125);
  assert.equal(r.input.purchasesPerYear, EXAMPLE_LTV_INPUT.purchasesPerYear);
  assert.equal(r.input.grossMarginPct, EXAMPLE_LTV_INPUT.grossMarginPct);
  assert.equal(r.input.retentionRate, EXAMPLE_LTV_INPUT.retentionRate);
  assert.ok(predictLTV(r.input) > predictLTV(EXAMPLE_LTV_INPUT));
});

test("sample data, no orders or no revenue keep the example inputs", () => {
  assert.deepEqual(ltvInputs([{ revenue: 1000, conversions: 8 }], false), { input: EXAMPLE_LTV_INPUT, aovFromData: false });
  assert.deepEqual(ltvInputs([{ revenue: 1000, conversions: 0 }], true), { input: EXAMPLE_LTV_INPUT, aovFromData: false });
  assert.deepEqual(ltvInputs([{ revenue: 0, conversions: 5 }], true), { input: EXAMPLE_LTV_INPUT, aovFromData: false });
  assert.deepEqual(ltvInputs([], true), { input: EXAMPLE_LTV_INPUT, aovFromData: false });
  assert.deepEqual(ltvInputs([{ revenue: Number.NaN, conversions: 3 }], true), { input: EXAMPLE_LTV_INPUT, aovFromData: false });
});

test("the analytics page uses the helper, and the label is translated without dashes", async () => {
  const { readFileSync } = await import("node:fs");
  const page = readFileSync("app/(app)/analytics/page.tsx", "utf8");
  assert.match(page, /ltvInputs\(periodsS\.data, periodsS\.isReal\)/);
  assert.doesNotMatch(page, /aov: 82/);
  for (const locale of ["en", "ar", "ja"] as const) {
    const v = t(locale, "analytics.ltvAovReal");
    assert.notEqual(v, "analytics.ltvAovReal");
    if (locale !== "en") assert.notEqual(v, t("en", "analytics.ltvAovReal"));
    assert.doesNotMatch(v, /[-–—]/);
  }
});
