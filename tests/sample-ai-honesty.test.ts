import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { MockAIProvider } from "../lib/ai/providers/mock";
import { selectProvider } from "../lib/ai/router";
import { runSiteAudit } from "../lib/stores/audit";
import { optimizeForChannel } from "../lib/stores/sync";
import { SAMPLE_PRODUCTS } from "../lib/creatives/sample-products";
import type { AdapterProduct } from "../lib/stores/types";

// Keyless (mock) AI output must be labeled as a sample and must not invent
// facts. No provider keys are set here, so nothing leaves the process.
const KEYS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER"];
const saved: Record<string, string | undefined> = {};
before(() => { for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; } });
after(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

const product = { externalId: "p1", title: "Merino Wool Crew Sweater", description: "Soft knit.", price: 89, currency: "USD" } as unknown as AdapterProduct;
const CLAIMS = /best.?selling|limited.?edition|editor'?s pick|social proof|inferred|modeled|scarcity/i;

test("with no AI key the router picks the mock provider", () => {
  assert.equal(selectProvider().name, "mock");
});

test("a mock audit is marked as a sample and its text claims no analysis", async () => {
  const audit = await runSiteAudit("demo.myshop.example");
  assert.equal(audit.source, "sample");
  const text = [audit.summary, ...audit.findings.flatMap((f) => [f.finding, f.recommendation])].join(" ");
  assert.match(audit.summary, /^Sample/);
  assert.doesNotMatch(text, /Detected|likely suppresses|Solid foundation/);
});

test("mock product copy keeps the merchant's title and adds no claims or dashes", async () => {
  for (const channel of ["google", "meta", "tiktok", "pinterest", "amazon"]) {
    const copy = await optimizeForChannel(product, channel);
    assert.equal(copy.sample, true);
    assert.equal(copy.title, product.title, channel);
    const text = [copy.title, copy.description, ...copy.bullets].join(" ");
    assert.doesNotMatch(text, CLAIMS, channel);
    assert.doesNotMatch(text, /[–—]| \/ /, channel);
  }
});

test("a mock campaign draft does not claim modeling or audience inference", async () => {
  const res = await new MockAIProvider().complete({ task: "campaign_draft", prompt: "BRIEF: spring sale", json: true } as never);
  const body = JSON.parse(res.text);
  assert.doesNotMatch(`${body.audience} ${body.rationale}`, CLAIMS);
  assert.match(body.audience, /^Sample/);
});

test("output from a real provider is marked as ai, not sample", async () => {
  const orig = MockAIProvider.prototype.complete;
  MockAIProvider.prototype.complete = async function (req) {
    const r = await orig.call(this, req);
    return { ...r, provider: "anthropic" };
  };
  try {
    assert.equal((await runSiteAudit("demo.myshop.example")).source, "ai");
    assert.equal((await optimizeForChannel(product, "meta")).sample, false);
  } finally {
    MockAIProvider.prototype.complete = orig;
  }
});

test("the stores screen hides the score and placeholder text unless the audit is real", () => {
  const ui = readFileSync("components/stores/StoresClient.tsx", "utf8");
  assert.match(ui, /audit\.source === "ai" \? \(\s*<div[\s\S]*?\{audit\.score\}/);
  assert.match(ui, /audit\.source === "ai" && <div className="space-y-2">/);
  assert.match(ui, /copy\.sample \?/);
  const actions = readFileSync("app/(app)/stores/actions.ts", "utf8");
  assert.match(actions, /source: "none"/);
});

test("sample labels are translated in en, ar and ja without dashes", () => {
  const keys = ["stores.auditSampleBadge", "stores.auditSampleNote", "stores.auditNoneBadge", "stores.auditNoneNote", "stores.copySampleBadge", "stores.copySampleNote"];
  for (const key of keys) {
    for (const locale of ["en", "ar", "ja"] as const) {
      const v = t(locale, key);
      assert.notEqual(v, key, `${locale} ${key}`);
      if (locale !== "en") assert.notEqual(v, t("en", key), `${locale} ${key} is untranslated`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${key}`);
    }
  }
});

test("sample studio products are labeled samples with no dashes", () => {
  assert.ok(SAMPLE_PRODUCTS.length >= 1);
  for (const p of SAMPLE_PRODUCTS) {
    assert.ok(p.title && p.description && p.price, p.title);
    assert.doesNotMatch(`${p.title} ${p.description}`, /[–—]|best.?selling/i, p.title);
  }
});
