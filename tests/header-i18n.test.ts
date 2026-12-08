import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The app header shows the workspace name fallback and the member's role; both
// must read in the viewer's language.
const ROLES = ["owner", "admin", "editor", "analyst", "viewer"];

test("workspace fallbacks and roles are translated in en, ar and ja", () => {
  for (const loc of ["en", "ar", "ja"] as const) {
    for (const k of ["app.demoWorkspace", "app.defaultWorkspace", ...ROLES.map((r) => `role.${r}`)]) {
      const v = t(loc, k);
      assert.notEqual(v, k, `${loc} ${k} missing`);
      if (loc !== "en") assert.notEqual(v, t("en", k), `${loc} ${k} untranslated`);
      assert.doesNotMatch(v, /[-–—]/);
    }
  }
});

test("the app header uses the translated fallback and role", () => {
  const src = readFileSync("app/(app)/layout.tsx", "utf8");
  assert.doesNotMatch(src, /"Demo workspace"|[^$]\{org\.role\}/);
  assert.match(src, /role\.\$\{org\.role\}/);
});
