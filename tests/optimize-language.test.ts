import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MockAIProvider } from "../lib/ai/providers/mock";
import { optimizeForChannel, optimizeSystem } from "../lib/stores/sync";
import { t, codeLabel } from "../lib/i18n";
import type { CompletionRequest } from "../lib/ai/types";

// Product copy rewritten for a channel on the Stores screen is written in the
// viewer's language, and the channel select shows translated channel names.
// Keyless mock AI only, so nothing leaves the process.
for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER"]) delete process.env[k];

const RULE = /Do not invent reviews, ratings, testimonials/;

test("the rewrite instructions name the viewer's language and keep the honesty rule", () => {
  assert.match(optimizeSystem("ar"), /in Arabic\./);
  assert.match(optimizeSystem("ja"), /in Japanese\./);
  assert.match(optimizeSystem(), /in English\./);
  assert.match(optimizeSystem("xx" as never), /in English\./);
  for (const loc of ["en", "ar", "ja"] as const) assert.match(optimizeSystem(loc), RULE);
});

test("the language reaches the AI request", async () => {
  const seen: CompletionRequest[] = [];
  const orig = MockAIProvider.prototype.complete;
  MockAIProvider.prototype.complete = async function (req) { seen.push(req); return orig.call(this, req); };
  try {
    const copy = await optimizeForChannel({ externalId: "p1", title: "Merino Sweater", description: "Soft knit.", price: 25, currency: "OMR" } as never, "google", "ar");
    assert.equal(copy.sample, true);
  } finally { MockAIProvider.prototype.complete = orig; }
  assert.equal(seen.length, 1);
  assert.equal(seen[0].system, optimizeSystem("ar"));
});

test("the optimize action passes the request language", () => {
  const src = readFileSync("app/(app)/stores/actions.ts", "utf8");
  assert.match(src, /optimizeForChannel\(product, channel, language\)/);
});

test("the product row channel select is labeled and translated", () => {
  const src = readFileSync("components/stores/StoresClient.tsx", "utf8");
  assert.doesNotMatch(src, /<option key=\{c\} value=\{c\}>\{c\}<\/option>/);
  assert.match(src, /aria-label=\{t\("creative\.channel"\)\} className="(max-w-full )?rounded-lg bg-surface-2 border border-line text-xs/);
  assert.equal(codeLabel((k) => t("ar", k), "channel", "google"), "جوجل");
});

test("merchant product text keeps its own direction inside the Arabic layout", () => {
  const src = readFileSync("components/stores/StoresClient.tsx", "utf8");
  assert.match(src, /<div dir="auto" className="text-sm font-medium truncate">\{product\.title\}/);
  assert.match(src, /<div dir="auto" className="text-xs text-dim truncate">\{product\.description\}/);
});
