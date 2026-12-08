import { test } from "node:test";
import assert from "node:assert/strict";
import { applyGuardrails, bannedWordPattern, DEFAULT_BRAND } from "../lib/creative/brand";
import { generateCreative } from "../lib/creative/generate";

// Force the keyless mock AI and no image provider: these tests make no network calls.
for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER", "REPLICATE_API_TOKEN", "ENABLE_OPENAI_IMAGES"]) delete process.env[k];

const brand = DEFAULT_BRAND;

test("Arabic banned words are removed from Arabic copy", () => {
  const r = applyGuardrails({ headline: "نتائج مضمونة لبشرتك", body: "الأرخص في السوق ومعجزة حقيقية", cta: "تسوّق الآن" }, brand, "تسوّق الآن");
  assert.doesNotMatch(r.copy.headline, /مضمونة/);
  assert.doesNotMatch(r.copy.body, /الأرخص/);
  assert.match(r.copy.headline, /نتائج/);
  assert.ok(r.violations.length >= 2);
});

test("Japanese banned words are removed even without spaces", () => {
  const r = applyGuardrails({ headline: "奇跡の美容液", body: "業界最安値で効果保証。", cta: "今すぐ購入" }, brand, "今すぐ購入");
  assert.doesNotMatch(r.copy.headline, /奇跡/);
  assert.doesNotMatch(r.copy.body, /最安|効果保証/);
  assert.match(r.copy.headline, /美容液/);
});

test("words ending in a symbol are matched and partial words are left alone", () => {
  assert.ok(bannedWordPattern("آمن 100%").test("منتج آمن 100% للأطفال"));
  const r = applyGuardrails({ headline: "Unguaranteedly soft", body: "Miracles aside, it is 100% safe.", cta: "Shop now" }, brand);
  assert.equal(r.copy.headline, "Unguaranteedly soft", "no match inside a longer word");
  assert.doesNotMatch(r.copy.body, /100% safe/);
  // A brand word in Arabic is not removed from inside a longer Arabic word.
  assert.equal(applyGuardrails({ headline: "أرخصها", body: "", cta: "x" }, brand).copy.headline, "أرخصها");
});

test("emptied call to action falls back to the given language", () => {
  const custom = { ...brand, bannedWords: ["تسوّق الآن"] };
  assert.equal(applyGuardrails({ headline: "h", body: "b", cta: "تسوّق الآن" }, custom, "اشترِ الآن").copy.cta, "اشترِ الآن");
  assert.equal(applyGuardrails({ headline: "h", body: "b", cta: "guaranteed" }, brand).copy.cta, "Shop now");
});

test("headline is cut by characters without splitting an emoji", () => {
  const r = applyGuardrails({ headline: "😀".repeat(70), body: "", cta: "Go" }, brand);
  assert.equal(Array.from(r.copy.headline).length, brand.maxHeadlineLen);
  assert.ok(!/[\uD800-\uDBFF]$/.test(r.copy.headline), "no lone surrogate at the end");
});

test("generated Arabic creative keeps an Arabic call to action (mock AI, no network)", async () => {
  const c = await generateCreative({ productTitle: "عطر", productDescription: "عطر خفيف.", channel: "meta", format: "static", language: "ar" });
  assert.equal(c.copy.cta, "تسوّق الآن");
});
