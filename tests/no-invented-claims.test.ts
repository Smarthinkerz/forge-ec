import { test } from "node:test";
import assert from "node:assert/strict";
import { MockAIProvider } from "../lib/ai/providers/mock";
import { generateCreative } from "../lib/creative/generate";
import { optimizeForChannel } from "../lib/stores/sync";
import { NO_INVENTED_CLAIMS, noInventedClaims } from "../lib/ai/honesty";
import { NO_INVENTED_CLAIMS as LANDING_RULE } from "../lib/funnel/landing";
import type { CompletionRequest } from "../lib/ai/types";

// Keyless mock AI only: no provider keys, so nothing leaves the process.
for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER", "IMAGE_PROVIDER", "OPENAI_IMAGE_MODEL"]) delete process.env[k];

async function capture<T>(fn: () => Promise<T>) {
  const seen: CompletionRequest[] = [];
  const orig = MockAIProvider.prototype.complete;
  MockAIProvider.prototype.complete = async function (req) { seen.push(req); return orig.call(this, req); };
  try { const r = await fn(); return { r, seen }; } finally { MockAIProvider.prototype.complete = orig; }
}

const RULE = /Do not invent reviews, ratings, testimonials, customer or sales numbers, statistics, awards, discounts, prices or deadlines/;

test("creative studio ad copy prompt forbids invented proof in every language", async () => {
  for (const language of ["en", "ar", "ja"] as const) {
    const { seen } = await capture(() => generateCreative({ productTitle: "Merino Sweater", productDescription: "Soft knit.", channel: "meta", format: "static", language }));
    assert.equal(seen.length, 1);
    assert.match(seen[0].system, RULE);
    assert.match(seen[0].system, /Use only facts from the title and description\./);
  }
});

test("creative prompt passes a known price so the model never has to guess one", async () => {
  const { seen } = await capture(() => generateCreative({ productTitle: "Merino Sweater", productDescription: "Soft knit.", price: "25 OMR", channel: "meta", format: "static" }));
  assert.match(seen[0].prompt, /\nPRICE: 25 OMR$/);
  assert.match(seen[0].system, /title, description and price/);
  const none = await capture(() => generateCreative({ productTitle: "Merino Sweater", productDescription: "Soft knit.", channel: "meta", format: "static" }));
  assert.doesNotMatch(none.seen[0].prompt, /PRICE/);
});

test("channel product optimization prompt forbids invented proof", async () => {
  const { seen } = await capture(() => optimizeForChannel({ externalId: "p1", title: "Merino Sweater", description: "Soft knit.", price: 25, currency: "OMR" } as never, "google").catch(() => null));
  assert.equal(seen.length, 1);
  assert.match(seen[0].system, RULE);
  assert.doesNotMatch(seen[0].system, /Keep claims truthful\./);
});

test("landing generator and the shared helper use the same rule", () => {
  assert.equal(LANDING_RULE, NO_INVENTED_CLAIMS);
  assert.equal(noInventedClaims(), NO_INVENTED_CLAIMS);
  assert.match(noInventedClaims("the brief"), /^Use only facts from the brief\./);
});
