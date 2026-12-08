import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { cleanOffer, previewOffer, MAX_OFFER_LENGTH, personalize } from "../lib/funnel/personalize";

// The onsite banner preview must never present an offer the merchant did not set
// as if it were real: sample offers are labeled as examples, and a merchant offer
// replaces them.

test("the sample offer is shown and flagged as an example when the merchant set none", () => {
  assert.deepEqual(previewOffer("", "Sample"), { text: "Sample", isExample: true });
  assert.deepEqual(previewOffer("   \n ", "Sample"), { text: "Sample", isExample: true });
});

test("a merchant offer replaces the sample and is not flagged", () => {
  assert.deepEqual(previewOffer("  Free gift wrap  ", "Sample"), { text: "Free gift wrap", isExample: false });
});

test("merchant offers are cleaned and capped", () => {
  assert.equal(cleanOffer("a\u0000b\n\tc   d"), "a b c d");
  assert.equal(cleanOffer("x".repeat(200)).length, MAX_OFFER_LENGTH);
});

test("the example label is translated, dash free, and the new visitor headline promises nothing", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const k of ["orch.offerLabel", "orch.offerPlaceholder", "orch.offerExample"]) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k} missing`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${k} has a dash`);
    }
  }
  assert.doesNotMatch(t("en", "orch.p.new.headline"), /free|ships/i);
  assert.doesNotMatch(personalize("new").headline, /free|ships/i);
});

test("the orchestration screen uses the merchant offer helper and shows the example label", () => {
  const src = readFileSync("components/funnel/OrchestrationClient.tsx", "utf8");
  assert.match(src, /previewOffer\(/);
  assert.match(src, /orch\.offerExample/);
  assert.doesNotMatch(src, /\{t\(`orch\.p\.\$\{p\.segment\}\.offer`\)\}/);
});
