import { test } from "node:test";
import assert from "node:assert/strict";
import { t, dir } from "../lib/i18n";

test("translations resolve with fallback", () => {
  assert.equal(t("en", "nav.dashboard"), "Dashboard");
  assert.equal(t("ar", "nav.dashboard"), "لوحة التحكم");
  assert.equal(t("en", "missing.key"), "missing.key");
});
test("arabic is RTL", () => {
  assert.equal(dir("ar"), "rtl");
  assert.equal(dir("en"), "ltr");
});

test("customer facing translations contain no em or en dashes", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../lib/i18n/index.ts", import.meta.url), "utf8");
  const offenders = src.split("\n").filter((l) => /^\s*"[^"]+":\s*"/.test(l) && /[–—]/.test(l));
  assert.deepEqual(offenders, []);
});
