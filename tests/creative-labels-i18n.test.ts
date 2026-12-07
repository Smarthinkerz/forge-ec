import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { CREATIVE_CHANNELS, CREATIVE_FORMATS } from "../lib/validation/actions";
import { MockAIProvider } from "../lib/ai/providers/mock";

// Channel and format labels and the keyless sample note in the creative
// studio come from translation keys, so ar and ja do not show raw codes.
const LOCALES = ["en", "ar", "ja"] as const;
const src = readFileSync(new URL("../components/creative/CreativeClient.tsx", import.meta.url), "utf8");

test("every channel and format has a label in en, ar, ja without dashes", () => {
  const keys = [
    ...CREATIVE_CHANNELS.map((c) => `creative.channelName.${c}`),
    ...CREATIVE_FORMATS.map((f) => `creative.formatName.${f}`),
    "creative.sampleBadge", "creative.sampleCopyNote",
  ];
  for (const l of LOCALES) for (const k of keys) {
    const v = t(l, k);
    assert.notEqual(v, k, `${l} ${k} missing`);
    assert.doesNotMatch(v, /[-–—]/, `${l} ${k} has a dash`);
  }
  for (const k of ["creative.formatName.static", "creative.formatName.ugc", "creative.sampleCopyNote"]) {
    assert.notEqual(t("ar", k), t("en", k)); assert.notEqual(t("ja", k), t("en", k));
  }
});

test("studio renders translated labels, not raw codes", () => {
  assert.match(src, /t\(`creative\.channelName\.\$\{c\}`\)/);
  assert.match(src, /t\(`creative\.formatName\.\$\{f\}`\)/);
  assert.doesNotMatch(src, /\{c\.channel\} · \{c\.format\}/);
  assert.doesNotMatch(src, /\{s\.format\} · /);
});

test("keyless copy is flagged as a sample in the card", async () => {
  const p = new MockAIProvider();
  assert.equal(p.name, "mock");
  assert.match(src, /c\.provider === "mock" && <p[^>]*>\{t\("creative\.sampleCopyNote"\)\}/);
});
