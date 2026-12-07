import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { predictPerformance, FACTOR_TEXT } from "../lib/creative/predict";

// The creative score is a rule of thumb over the copy, not a model trained on
// ad results. Screens must call it an estimate and show its reasons in the
// viewer's language without dash characters.
const LOCALES = ["en", "ar", "ja"] as const;

test("every factor has English text, codes line up with reasoning", () => {
  const cases = [
    { headline: "Save 20% on trail shoes today", body: "Free shipping", cta: "Shop now" },
    { headline: "x", body: "y".repeat(200), cta: "" },
  ];
  for (const c of cases) {
    const p = predictPerformance(c);
    assert.ok(p.factors && p.factors.length === p.reasoning.length);
    p.factors!.forEach((f, i) => assert.equal(p.reasoning[i], FACTOR_TEXT[f]));
  }
  const all = new Set([...predictPerformance(cases[0]).factors!, ...predictPerformance(cases[1]).factors!]);
  for (const f of ["headlineGood", "headlineOutside", "ctaClear", "ctaWeak", "number", "urgency", "benefit", "bodyLong"]) assert.ok(all.has(f), f);
});

test("factor text and estimate labels are translated without dashes", () => {
  const keys = [...Object.keys(FACTOR_TEXT).map((f) => `creative.factor.${f}`), "creative.predicted", "creative.predictedCtr", "creative.scoreNote"];
  for (const locale of LOCALES) {
    for (const k of keys) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k} missing`);
      if (locale !== "en") assert.notEqual(v, t("en", k), `${locale} ${k} untranslated`);
      assert.doesNotMatch(v, /[-–—〜~]/, `${locale} ${k} has a dash`);
    }
  }
  for (const [f, text] of Object.entries(FACTOR_TEXT)) {
    assert.equal(t("en", `creative.factor.${f}`), text);
    assert.doesNotMatch(text, /[-–—\/>]/);
  }
  assert.doesNotMatch(t("en", "creative.predictedCtr"), /predicted/i);
  assert.match(t("en", "creative.scoreNote"), /rule of thumb/i);
});

test("the creative card shows translated reasons and the estimate note", () => {
  const src = readFileSync("components/creative/CreativeClient.tsx", "utf8");
  assert.match(src, /code \? t\(`creative\.factor\.\$\{code\}`\) : r/);
  assert.match(src, /\{t\("creative\.scoreNote"\)\}/);
});
