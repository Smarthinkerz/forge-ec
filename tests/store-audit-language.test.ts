import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runSiteAudit, siteAuditSystem } from "../lib/stores/audit";

// The AI store audit is written in the viewer's interface language
// (en, ar, ja) instead of always in English.

test("the audit instructions name the viewer's language", () => {
  assert.match(siteAuditSystem("ar"), /in Arabic/);
  assert.match(siteAuditSystem("ja"), /in Japanese/);
  assert.match(siteAuditSystem(), /in English/);
  for (const loc of ["en", "ar", "ja"] as const) {
    assert.match(siteAuditSystem(loc), /severity as high, medium or low/);
    assert.match(siteAuditSystem(loc), /strict JSON/);
  }
  // An unknown value falls back to English instead of "undefined".
  assert.match(siteAuditSystem("xx" as never), /in English/);
});

test("the store actions pass the viewer's language to every audit", () => {
  const src = readFileSync("app/(app)/stores/actions.ts", "utf8");
  assert.doesNotMatch(src, /runSiteAudit\(synced\.store\.domain\)/);
  assert.equal(src.match(/runSiteAudit\(synced\.store\.domain, "", language\)/g)?.length, 2);
  assert.match(src, /const language = await requestLocale\(\)/);
  assert.match(readFileSync("lib/i18n/server.ts", "utf8"), /get\("locale"\)/);
});

test("the keyless audit still runs with a language (no outbound request)", async () => {
  const audit = await runSiteAudit("demo.myshop.example", "", "ar");
  assert.equal(audit.source, "sample");
});
