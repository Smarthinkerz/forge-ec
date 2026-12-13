import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chartAxisTick, chartColors, chartTooltip } from "../lib/charts/theme";

// Chart strokes, grid, axis and tooltip were hard coded dark theme colors, so
// in light mode the tooltip was a dark box and the grid lines were invisible.

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const darkBlock = css.slice(css.indexOf(":root"), css.indexOf(".light"));
const lightBlock = css.slice(css.indexOf(".light"));

function tokensIn(v: string) {
  return [...v.matchAll(/var\(--([a-z-]+)\)/g)].map((m) => m[1]);
}

test("every chart color is a theme token defined in both themes", () => {
  const values = [
    ...Object.values(chartColors),
    chartAxisTick.fill,
    chartTooltip.contentStyle.background,
    chartTooltip.contentStyle.border,
    chartTooltip.contentStyle.color,
    chartTooltip.labelStyle.color,
    chartTooltip.cursor.stroke,
  ];
  for (const v of values) {
    const names = tokensIn(v);
    assert.ok(names.length > 0, `${v} is not a theme token`);
    for (const n of names) {
      assert.match(darkBlock, new RegExp(`--${n}:`), `--${n} missing in dark theme`);
      assert.match(lightBlock, new RegExp(`--${n}:`), `--${n} missing in light theme`);
    }
  }
});

test("revenue and spend use different tokens", () => {
  assert.notEqual(chartColors.revenue, chartColors.spend);
});

test("charts use the shared theme colors, no hard coded rgb or hex values", () => {
  for (const f of ["../components/dashboard/PerformanceChart.tsx", "../components/analytics/AnalyticsClient.tsx"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(src, /from "@\/lib\/charts\/theme"/, f);
    assert.match(src, /<Tooltip \{\.\.\.chartTooltip\} \/>/, f);
    assert.doesNotMatch(src, /"rgb\(\d/, f);
    assert.doesNotMatch(src, /"#[0-9a-fA-F]{3,6}"/, f);
  }
});
