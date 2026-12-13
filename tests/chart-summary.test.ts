import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { fill, revenueSpendSummary, forecastSummary } from "../lib/charts/summary";

// Recharts draws SVG only; the dashboard and forecast charts had no text alternative.
const en = (k: string) => t("en", k);

test("fill replaces known placeholders and keeps unknown ones", () => {
  assert.equal(fill("{a} and {b}", { a: "1" }), "1 and {b}");
});

test("revenue and spend summary states range, totals and peak day", () => {
  const s = revenueSpendSummary([
    { date: "2026-12-01", spend: 100, revenue: 300 },
    { date: "2026-12-02", spend: 200, revenue: 900 },
    { date: "2026-12-03", spend: 50, revenue: 100 },
  ], en);
  assert.equal(s, "Daily revenue and spend from 2026-12-01 to 2026-12-03. Total revenue $1,300, total spend $350. Highest revenue day: 2026-12-02, $900.");
  assert.equal(revenueSpendSummary([], en), "No data to chart yet.");
});

test("forecast summary names last actual and last projected values", () => {
  const pts = [
    { date: "2026-12-01", roas: 3.1, projected: false },
    { date: "2026-12-02", roas: 3.4, projected: false },
    { date: "2026-12-03", roas: 3.5, projected: true },
    { date: "2026-12-04", roas: 3.6, projected: true },
  ];
  assert.equal(forecastSummary(pts, en), "Daily ROAS from 2026-12-01 to 2026-12-04. Last actual ROAS 3.4x on 2026-12-02. Projected ROAS 3.6x on 2026-12-04.");
  assert.equal(forecastSummary(pts.slice(0, 2), en), "Daily ROAS from 2026-12-01 to 2026-12-02. Last ROAS 3.4x on 2026-12-02.");
  assert.equal(forecastSummary(pts.slice(2), en), "Projected daily ROAS from 2026-12-03 to 2026-12-04, ending at 3.6x on 2026-12-04.");
  assert.equal(forecastSummary([], en), "No data to chart yet.");
});

test("summaries are translated and leave no placeholder behind", () => {
  const pts = [{ date: "2026-12-01", roas: 3, projected: false }, { date: "2026-12-02", roas: 4, projected: true }];
  for (const locale of ["ar", "ja"] as const) {
    const tr = (k: string) => t(locale, k);
    for (const s of [revenueSpendSummary([{ date: "2026-12-01", spend: 1, revenue: 2 }], tr), forecastSummary(pts, tr), forecastSummary(pts.slice(0, 1), tr), forecastSummary(pts.slice(1), tr)]) {
      assert.doesNotMatch(s, /\{\w+\}/);
      assert.doesNotMatch(s, /^Daily|^Projected/);
    }
  }
});

test("both charts render the summary as a figure caption and translate series names", () => {
  const chart = readFileSync(new URL("../components/dashboard/PerformanceChart.tsx", import.meta.url), "utf8");
  assert.match(chart, /<figure className="h-72 w-full">\s*<figcaption className="sr-only">\{summary\}<\/figcaption>/);
  assert.match(chart, /name=\{labels\.revenue\}/);
  assert.doesNotMatch(chart, /name="(Revenue|Spend)"/);
  const analytics = readFileSync(new URL("../components/analytics/AnalyticsClient.tsx", import.meta.url), "utf8");
  assert.match(analytics, /<figcaption className="sr-only">\{forecastSummary\(forecast, t\)\}<\/figcaption>/);
  const page = readFileSync(new URL("../app/(app)/dashboard/page.tsx", import.meta.url), "utf8");
  assert.match(page, /summary=\{revenueSpendSummary\(series, \(k\) => t\(locale, k\)\)\}/);
});
