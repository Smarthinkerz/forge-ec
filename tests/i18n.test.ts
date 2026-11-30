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

test("landing copy only claims what the product does today", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    const keys = ["landing.heroSub", "landing.feat1Desc", "landing.feat2Desc", "landing.feat5Desc", "landing.footerNote"];
    for (const k of keys) assert.notEqual(t(locale, k), k, `${locale} ${k} missing`);
  }
  const en = ["landing.heroSub", "landing.feat1Desc", "landing.feat2Desc", "landing.feat5Desc", "landing.footerNote"].map((k) => t("en", k)).join(" ");
  // Agents run on demand, channel adapters are sandbox only, RTL ships today.
  for (const claim of [/24\/7/, /real time/i, /on the roadmap/i, /phase \d/i, /100\+/]) assert.doesNotMatch(en, claim);
  assert.match(t("en", "landing.feat1Desc"), /sandbox/i);
});
