import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// At 360px the "Workspace" label and the workspace name wrapped to two lines
// next to the header controls (worst in Arabic and Japanese).
const layout = readFileSync(new URL("../app/(app)/layout.tsx", import.meta.url), "utf8");
const header = layout.slice(layout.indexOf("<header"), layout.indexOf("</header>"));

test("the Workspace label is hidden on phones and never wraps", () => {
  assert.match(header, /className="hidden sm:inline shrink-0 whitespace-nowrap text-dim">\{t\(locale, "app\.workspace"\)\}/);
});

test("the workspace name stays on one line and truncates, with the full name as a title", () => {
  assert.match(header, /className="min-w-0 truncate whitespace-nowrap font-medium" title=\{orgLabel\}>\{orgLabel\}</);
  assert.match(header, /<div className="flex min-w-0 items-center gap-2 text-sm">/);
});

test("header controls never shrink and the sign out button keeps its name for screen readers", () => {
  assert.match(header, /<div className="flex shrink-0 items-center/);
  assert.match(header, /<span className="sr-only sm:not-sr-only">\{t\(locale, "app\.signOut"\)\}<\/span>/);
});

test("phone padding is tighter than desktop", () => {
  assert.match(header, /px-4 sm:px-6/);
});
