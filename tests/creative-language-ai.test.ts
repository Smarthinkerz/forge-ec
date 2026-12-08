import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// Arabic ad with a configured AI provider. The key is a placeholder and fetch
// is stubbed, so nothing reaches a real provider. The env is set before the
// import because the router builds its provider list once per process.
const VARS = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER"];
const realFetch = globalThis.fetch;
const saved = Object.fromEntries(VARS.map((k) => [k, process.env[k]]));
const bodies: { messages?: { role: string; content: string }[] }[] = [];
let generateCreative: typeof import("../lib/creative/generate").generateCreative;

before(async () => {
  for (const k of VARS) delete process.env[k];
  process.env.OPENAI_API_KEY = "test-openai";
  process.env.AI_DEFAULT_PROVIDER = "openai";
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body ?? "{}")));
    const content = JSON.stringify({ title: "سترة صوف ناعمة", description: "دفء يومي بخامة طبيعية." });
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  ({ generateCreative } = await import("../lib/creative/generate"));
});
after(() => {
  globalThis.fetch = realFetch;
  for (const k of VARS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

test("Arabic ad: prompt asks for Arabic, CTA is Arabic, banner is right to left", async () => {
  const c = await generateCreative({ productTitle: "Merino Sweater", productDescription: "Soft knit.", price: "$89", channel: "meta", format: "static", language: "ar" });
  assert.equal(bodies.length, 1);
  const system = bodies[0].messages?.find((m) => m.role === "system")?.content ?? "";
  assert.match(system, /Write every field in Arabic\./);
  assert.equal(c.provider, "openai");
  assert.equal(c.language, "ar");
  assert.equal(c.copy.headline, "سترة صوف ناعمة");
  assert.equal(c.copy.cta, "تسوّق الآن");
  assert.ok(c.previewSvg?.includes(`direction="rtl"`));
  assert.ok(c.previewSvg?.includes(`x="556"`)); // text column starts at the right edge
  assert.ok(c.previewSvg?.includes("تسوّق الآن"));
});
