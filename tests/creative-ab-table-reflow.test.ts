import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The simulated A/B table has six columns and pushed the page 14px sideways
// at 320px. It now scrolls inside a named, keyboard focusable region, and its
// alignment uses start and end so it mirrors in Arabic.

const src = readFileSync("components/creative/CreativeClient.tsx", "utf8");
const panel = src.slice(src.indexOf("function ABPanel"));

test("the A/B table sits in a named, focusable scroll region", () => {
  assert.match(panel, /<div role="region" aria-label=\{t\("creative\.abResults"\)\} tabIndex=\{0\} className="mb-4 max-w-full overflow-x-auto rounded-lg">\s*<table className="w-full text-sm whitespace-nowrap">/);
  assert.match(panel, /<\/table>\s*<\/div>/);
  for (const loc of ["en", "ar", "ja"] as const) assert.notEqual(t(loc, "creative.abResults"), "creative.abResults");
});

test("the A/B table uses logical alignment, not left and right", () => {
  const table = panel.slice(panel.indexOf("<table"), panel.indexOf("</table>"));
  assert.doesNotMatch(table, /text-(left|right)\b/);
  assert.match(table, /text-dim text-start border-b/);
  assert.equal((table.match(/py-2 ps-3 text-end/g) ?? []).length, 10);
});
