import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MockAIProvider } from "../lib/ai/providers/mock";
import { generateLandingVariants, ANGLES } from "../lib/funnel/landing";
import type { CompletionRequest } from "../lib/ai/types";

// Keyless mock AI only: no provider keys, so nothing leaves the process.
for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER"]) delete process.env[k];

async function capture(language?: "en" | "ar" | "ja") {
  const seen: CompletionRequest[] = [];
  const orig = MockAIProvider.prototype.complete;
  MockAIProvider.prototype.complete = async function (req) {
    seen.push(req);
    return orig.call(this, req);
  };
  try {
    const r = await generateLandingVariants({ productTitle: "Merino Sweater", productDescription: "Soft knit.", language }, 2);
    return { r, seen };
  } finally {
    MockAIProvider.prototype.complete = orig;
  }
}

test("landing variants are written in the chosen language with a matching CTA", async () => {
  const { r, seen } = await capture("ar");
  assert.equal(r.language, "ar");
  for (const req of seen) assert.match(req.system ?? "", /Write every field in Arabic/);
  for (const v of r.variants) assert.equal(v.cta, "تسوّق الآن");
  const ja = await capture("ja");
  assert.match(ja.seen[0].system ?? "", /Japanese/);
  assert.equal(ja.r.variants[0].cta, "今すぐショッピング");
});

test("language defaults to English and unknown values fall back to English", async () => {
  const { r, seen } = await capture();
  assert.equal(r.language, "en");
  assert.match(seen[0].system ?? "", /English/);
  assert.equal(r.variants[0].cta, "Shop now");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  assert.equal((await capture("fr" as any)).r.language, "en");
});

test("prompts forbid invented proof and no angle asks for social proof or urgency", async () => {
  const { seen } = await capture("en");
  for (const req of seen) {
    assert.match(req.system ?? "", /Do not invent reviews, ratings, testimonials/);
    assert.doesNotMatch(req.prompt, /social-proof|urgency/);
  }
  assert.ok(!ANGLES.some((a) => /social|urgency/.test(a)));
});

test("orchestration screen sends the language and offers the picker", () => {
  const src = readFileSync("components/funnel/OrchestrationClient.tsx", "utf8");
  assert.match(src, /generateLandingAction\(p\.title, p\.description, language\)/);
  assert.match(src, /AD_LANGUAGES\.map/);
  const actions = readFileSync("app/(app)/orchestration/actions.ts", "utf8");
  assert.match(actions, /isAdLanguage\(language\) \? language : "en"/);
});
