import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { MockAIProvider } from "../lib/ai/providers/mock";
import { draftCampaign } from "../lib/campaigns/builder";
import { generateLandingVariants } from "../lib/funnel/landing";
import { parseCampaignDraft } from "../lib/validation/actions";

// Keyless campaign drafts and landing variants are placeholders: they must be
// flagged as samples so the screens show no score, no winner and no invented
// audience. No provider keys are set here, so nothing leaves the process.
const KEYS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_DEFAULT_PROVIDER"];
const saved: Record<string, string | undefined> = {};
before(() => { for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; } });
after(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

test("a keyless campaign draft is flagged as a sample", async () => {
  const d = await draftCampaign("spring sale for runners", "meta");
  assert.equal(d.sample, true);
});

test("the sample flag is dropped before a draft is launched", async () => {
  const d = await draftCampaign("spring sale for runners", "meta");
  const parsed = parseCampaignDraft(d);
  assert.ok(parsed.ok);
  if (parsed.ok) assert.equal("sample" in parsed.draft, false);
});

test("keyless landing variants are flagged as a sample", async () => {
  const r = await generateLandingVariants({ productTitle: "Merino Sweater", productDescription: "Soft knit." }, 2);
  assert.equal(r.sample, true);
  assert.equal(r.variants.length, 2);
});

test("drafts and variants from a real provider are not samples", async () => {
  const orig = MockAIProvider.prototype.complete;
  MockAIProvider.prototype.complete = async function (req) {
    const r = await orig.call(this, req);
    return { ...r, provider: "anthropic" };
  };
  try {
    assert.equal((await draftCampaign("spring sale", "google")).sample, false);
    assert.equal((await generateLandingVariants({ productTitle: "Mat", productDescription: "Yoga mat." }, 2)).sample, false);
  } finally {
    MockAIProvider.prototype.complete = orig;
  }
});

test("screens hide the score, winner and audience for samples", () => {
  const orch = readFileSync("components/funnel/OrchestrationClient.tsx", "utf8");
  assert.match(orch, /const winner = !result\.sample && i === result\.winnerIndex/);
  assert.match(orch, /result\.sample\s*\?\s*<Badge tone="default">\{t\("orch\.landingSampleBadge"\)\}/);
  const camp = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");
  assert.match(camp, /draft\.sample \? "" : ` · \$\{draft\.audience\}`/);
  assert.match(camp, /draft\.sample && <p[^>]*>\{t\("campaigns\.draftSampleNote"\)\}/);
});

test("sample labels are translated in en, ar and ja without dashes", () => {
  const keys = ["campaigns.draftSampleBadge", "campaigns.draftSampleNote", "orch.landingSampleBadge", "orch.landingSampleNote"];
  for (const key of keys) {
    for (const locale of ["en", "ar", "ja"] as const) {
      const v = t(locale, key);
      assert.notEqual(v, key, `${locale} ${key}`);
      if (locale !== "en") assert.notEqual(v, t("en", key), `${locale} ${key} is untranslated`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${key}`);
    }
  }
});
