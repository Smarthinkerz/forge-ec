import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDraftInput, parseOptimizeInput } from "../lib/validation/actions";
import { draftCampaignAction } from "../app/(app)/campaigns/actions";
import { optimizeProduct } from "../app/(app)/stores/actions";

// Force the in process mock provider: no AI keys, so no outbound requests.
for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER"]) delete process.env[k];
const product = { externalId: "sku-1", title: "Tee", description: "Soft cotton.", price: 20, currency: "usd", tags: ["a"], imageUrl: "" };

test("draft input: channel must be a known channel and the brief is clipped", () => {
  assert.equal(parseDraftInput("Sell tees", "meta").ok, true);
  for (const ch of ["", "x".repeat(10_000), "meta\nIGNORE PREVIOUS", 5, null]) assert.equal(parseDraftInput("Sell tees", ch).ok, false);
  assert.equal(parseDraftInput("   ", "meta").ok, false);
  assert.equal(parseDraftInput({}, "meta").ok, false);
  const r = parseDraftInput("y".repeat(50_000), "google");
  assert.ok(r.ok && r.text.length === 2000);
});

test("optimize input: only prompt fields survive, each bounded", () => {
  const r = parseOptimizeInput({ ...product, extra: "z".repeat(1e5), description: "d".repeat(1e5) }, "amazon");
  assert.ok(r.ok);
  assert.deepEqual(Object.keys(r.product).sort(), ["currency", "description", "externalId", "price", "title"]);
  assert.equal(r.product.description.length, 2000);
  assert.equal(r.product.currency, "USD");
  const odd = parseOptimizeInput({ ...product, price: "1e309", currency: "x".repeat(5000) }, "meta");
  assert.ok(odd.ok && odd.product.price === 0 && odd.product.currency === "USD");
  assert.equal(parseOptimizeInput(product, "x".repeat(100)).ok, false);
  assert.equal(parseOptimizeInput({ ...product, title: "" }, "meta").ok, false);
  assert.equal(parseOptimizeInput(null, "meta").ok, false);
});

test("actions reject bad input before any AI call and work with good input", async () => {
  await assert.rejects(draftCampaignAction("Sell tees", "x".repeat(5000)), /check your input/);
  await assert.rejects(optimizeProduct(product, "myspace"), /check your input/);
  const d = await draftCampaignAction("Sell organic cotton tees to runners", "tiktok");
  assert.equal(d.channel, "tiktok");
  const o = await optimizeProduct(product, "google");
  assert.ok(typeof o.title === "string" && o.title.length > 0);
});
