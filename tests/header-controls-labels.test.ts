import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The theme button had only an English title ("Theme") as its name, and the
// language button an English title, in every language.
const controls = readFileSync(new URL("../components/app/Controls.tsx", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/(app)/layout.tsx", import.meta.url), "utf8");

test("header controls have translated accessible names", () => {
  assert.doesNotMatch(controls, /title="(Language|Theme)"/);
  assert.match(controls, /aria-label=\{`\$\{t\(lc, "app\.language"\)\}: \$\{locale\.toUpperCase\(\)\}`\}/);
  assert.match(controls, /aria-label=\{t\(lc, theme === "light" \? "app\.themeToDark" : "app\.themeToLight"\)\}/);
  assert.equal((controls.match(/type="button"/g) ?? []).length, 2);
});

test("header icons are decorative", () => {
  assert.doesNotMatch(controls, /<(Languages|Sun|Moon) className/);
  assert.match(layout, /<LogOut aria-hidden="true"/);
  assert.match(layout, /<span aria-hidden="true" className="h-8 w-8 rounded-full/);
});

test("labels exist in en, ar and ja", () => {
  for (const k of ["app.language", "app.themeToLight", "app.themeToDark"]) {
    const en = t("en", k);
    assert.notEqual(en, k);
    assert.notEqual(t("ar", k), en);
    assert.notEqual(t("ja", k), en);
  }
});
