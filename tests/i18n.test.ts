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

test("landing copy makes no compliance claims the code does not back", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    assert.doesNotMatch(t(locale, "landing.feat6Desc"), /GDPR|CCPA/);
  }
});

test("english landing and page metadata use no dash characters", async () => {
  const { readFileSync } = await import("node:fs");
  const keys = ["landing.badge", "landing.heroSub", "landing.feat1Title", "landing.feat1Desc", "landing.feat2Desc",
    "landing.feat3Desc", "landing.feat4Desc", "landing.feat5Title", "landing.feat5Desc", "landing.feat6Desc",
    "landing.featuresTitle", "marketing.tagline"];
  for (const k of keys) assert.doesNotMatch(t("en", k), /[-–—]/, k);
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const desc = layout.match(/description:\s*\n?\s*"([^"]+)"/);
  assert.ok(desc, "layout metadata description found");
  assert.doesNotMatch(desc![1], /[-–—]/);
  assert.doesNotMatch(desc![1], /multi.?channel ads/i);
});

test("no translation in any locale uses a dash character, hyphens included", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../lib/i18n/index.ts", import.meta.url), "utf8");
  const offenders = src.split("\n")
    .map((l) => l.match(/^\s*"([^"]+)":\s*"(.*)",?\s*$/))
    .filter((m): m is RegExpMatchArray => !!m && /[‐-―−-]/.test(m[2]))
    .map((m) => m[1]);
  assert.deepEqual(offenders, []);
});
