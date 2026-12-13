import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOCALES, t } from "../lib/i18n";

// Keyboard users had to Tab through the whole sidebar and header on every
// app page, and closing the Stores credentials form (or connecting a store)
// dropped focus to the page start.

test("skip link and store announcement are translated without dashes", () => {
  for (const loc of LOCALES) {
    for (const k of ["a11y.skipToMain", "a11y.storeReady"]) {
      const v = t(loc, k);
      assert.notEqual(v, k, `${loc} ${k} missing`);
      assert.doesNotMatch(v, /[-‐-―]/, `${loc} ${k} has a dash`);
      if (loc !== "en") assert.notEqual(v, t("en", k), `${loc} ${k} not translated`);
    }
  }
});

test("app layout starts with a skip link to a focusable main", () => {
  const src = readFileSync("app/(app)/layout.tsx", "utf8");
  const link = src.indexOf('<a href="#main"');
  assert.ok(link > 0, "skip link present");
  assert.ok(link < src.indexOf("<Sidebar"), "skip link comes before the sidebar");
  assert.ok(src.slice(link, link + 400).includes("sr-only focus:not-sr-only"), "hidden until focused");
  assert.ok(src.includes('t(locale, "a11y.skipToMain")'));
  assert.ok(src.includes('<main id="main" tabIndex={-1}'));
  assert.match(readFileSync("app/globals.css", "utf8"), /main\[tabindex="-1"\]:focus-visible \{ outline: none; \}/);
});

test("stores form close and connect return focus to the platform button and announce", () => {
  const src = readFileSync("components/stores/StoresClient.tsx", "utf8");
  assert.ok(src.includes("data-platform={p.id}"));
  assert.ok(src.includes("onClick={closeForm}"));
  assert.ok(src.includes('querySelector<HTMLElement>(`[data-platform="${returnTo}"]`)?.focus()'));
  assert.ok(src.includes("focusPicker(platform)"));
  assert.ok(src.includes("if (pending || !returnTo) return;"), "waits until the picker is enabled");
  assert.ok(src.includes('setAnnounce(t("a11y.storeReady"))'));
  assert.ok(src.includes("<LiveStatus message={announce} />"));
});
