import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOCALES, t } from "../lib/i18n";

// Keyboard pass: 15 form controls set outline-none with no focus style, so
// keyboard focus was invisible on them; picker buttons did not expose which
// option was selected; two icon only buttons had no name.

test("globals.css gives every interactive element a visible focus outline after the utilities", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const rule = css.indexOf(":is(a, button, input, select, textarea, summary, [tabindex]):focus-visible");
  assert.ok(rule > css.indexOf("@tailwind utilities;"), "rule must come after the utilities to beat outline-none");
  assert.match(css.slice(rule), /outline: 2px solid rgb\(var\(--forge\)\);/);
});

test("selection buttons expose aria-pressed", () => {
  const cases: [string, RegExp][] = [
    ["components/stores/StoresClient.tsx", /onClick=\{\(\) => pick\(p\.id\)\} disabled=\{pending\} aria-pressed=\{selected === p\.id\}/],
    ["components/agents/AgentsClient.tsx", /onClick=\{\(\) => setLevel\(l\.id\)\} aria-pressed=\{level === l\.id\}/],
    ["components/funnel/OrchestrationClient.tsx", /onClick=\{\(\) => setSegment\(s\)\} aria-pressed=\{segment === s\}/],
  ];
  for (const [f, re] of cases) assert.match(readFileSync(f, "utf8"), re, f);
});

test("icon only close and copy buttons have translated names", () => {
  assert.match(readFileSync("components/stores/StoresClient.tsx", "utf8"), /aria-label=\{t\("stores\.closeForm"\)\}/);
  assert.match(readFileSync("components/settings/ApiBrandingClient.tsx", "utf8"), /aria-label=\{t\(copied \? "settings\.keyCopied" : "settings\.copyKey"\)\}/);
  for (const loc of LOCALES) for (const k of ["stores.closeForm", "settings.copyKey", "settings.keyCopied"]) {
    assert.notEqual(t(loc, k), k, `${loc} ${k}`);
    if (loc !== "en") assert.notEqual(t(loc, k), t("en", k), `${loc} ${k} not translated`);
  }
});
