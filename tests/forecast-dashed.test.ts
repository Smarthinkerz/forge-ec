import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitForecast } from "../lib/analytics-engine/forecast";
import { t } from "../lib/i18n";

// The legend says "dashed = projected" but the forecast was one solid line.

test("splitForecast separates actual and projected and joins them at the last actual day", () => {
  const out = splitForecast([
    { date: "d1", roas: 3, projected: false },
    { date: "d2", roas: 4, projected: false },
    { date: "d3", roas: 5, projected: true },
  ]);
  assert.deepEqual(out, [
    { date: "d1", actual: 3, projected: null },
    { date: "d2", actual: 4, projected: 4 },
    { date: "d3", actual: null, projected: 5 },
  ]);
});

test("without a projection there is no dashed series", () => {
  const out = splitForecast([{ date: "d1", roas: 3, projected: false }, { date: "d2", roas: 4, projected: false }]);
  assert.ok(out.every((p) => p.projected === null));
  assert.deepEqual(splitForecast([]), []);
});

test("analytics draws a solid actual line and a dashed projected line", () => {
  const src = readFileSync(new URL("../components/analytics/AnalyticsClient.tsx", import.meta.url), "utf8");
  assert.match(src, /<LineChart data=\{forecastChart\}/);
  assert.match(src, /dataKey="actual" name=\{t\("analytics\.actual"\)\}/);
  assert.match(src, /dataKey="projected" name=\{t\("analytics\.projected"\)\}[^>]*strokeDasharray="6 4"/);
  assert.doesNotMatch(src, /dataKey="roas"/);
});

test("series names are translated", () => {
  for (const k of ["analytics.actual", "analytics.projected"]) {
    assert.notEqual(t("en", k), k);
    assert.notEqual(t("ar", k), t("en", k));
    assert.notEqual(t("ja", k), t("en", k));
  }
});
