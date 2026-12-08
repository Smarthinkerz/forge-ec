import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { generateCreative, deriveCta } from "../lib/creative/generate";
import { bannerSVG, wrap } from "../lib/creative/svg";
import { DEFAULT_BRAND } from "../lib/creative/brand";
import { parseCreativeInput } from "../lib/validation/actions";

// Ad language: the AI is told which language to write in, the call to action
// is localized and the banner lays Arabic out right to left. Every request
// goes to a stubbed fetch; nothing reaches a real provider.
const VARS = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER"];
const realFetch = globalThis.fetch;
let saved: Record<string, string | undefined> = {};
let bodies: unknown[] = [];

beforeEach(() => {
  saved = Object.fromEntries(VARS.map((k) => [k, process.env[k]]));
  for (const k of VARS) delete process.env[k];
  bodies = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body ?? "{}")));
    const content = JSON.stringify({ title: "سترة صوف ناعمة", description: "دفء يومي بخامة طبيعية." });
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of VARS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

const base = { productTitle: "Merino Sweater", productDescription: "Soft knit.", price: "$89", channel: "meta", format: "static" as const };

test("English stays the default and keeps a left to right banner", async () => {
  const c = await generateCreative(base); // no key: mock provider, no fetch.
  assert.equal(bodies.length, 0);
  assert.equal(c.language, "en");
  assert.equal(c.copy.cta, "Shop now");
  assert.ok(!c.previewSvg?.includes(`direction="rtl"`));
  // Set on the root so the Arabic app (dir=rtl) does not flip and clip it.
  assert.ok(c.previewSvg?.includes(`direction="ltr"`));
});

test("CTA follows channel and language", () => {
  assert.equal(deriveCta("amazon", "ja"), "今すぐ購入");
  assert.equal(deriveCta("pinterest", "ar"), "احصل على الإطلالة");
  assert.equal(deriveCta("google", "ja"), "今すぐショッピング");
  assert.equal(deriveCta("amazon"), "Buy now");
});

test("Japanese headline without spaces wraps onto several lines", () => {
  const lines = wrap("やわらかなメリノウールで毎日を心地よく過ごせるセーターです", 22, 3);
  assert.ok(lines.length >= 2);
  assert.ok(lines.every((l) => Array.from(l).length <= 22));
  const svg = bannerSVG({ brand: DEFAULT_BRAND, copy: { headline: "やわらかなメリノウールで毎日を心地よく過ごせるセーターです", body: "", cta: "今すぐ購入" }, productTitle: "セーター" });
  assert.ok(svg.includes("今すぐ購入"));
});

test("validation: language defaults to en and rejects unknown values", () => {
  const ok = parseCreativeInput(base);
  assert.ok(ok.ok && ok.input.language === "en");
  const ar = parseCreativeInput({ ...base, language: "ar" });
  assert.ok(ar.ok && ar.input.language === "ar");
  assert.equal(parseCreativeInput({ ...base, language: "fr" }).ok, false);
  assert.equal(parseCreativeInput({ ...base, language: "<script>" }).ok, false);
});
