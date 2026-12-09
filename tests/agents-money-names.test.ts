import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { runAgent } from "../lib/agents/engine";
import { campaignLabel, rationaleText, notesText, money } from "../lib/agents/text";
import { applyGuardrails } from "../lib/agents/guardrails";
import { evaluateCampaign } from "../lib/agents/rules";
import { DEFAULT_POLICY, DEFAULT_GUARDRAILS, type CampaignSnapshot } from "../lib/agents/types";

// The Agents screen shows amounts in the app currency format, per channel
// campaign names in the viewer's language, and reallocation moves as
// "more" or "less" instead of signed numbers.
const LOCALES = ["en", "ar", "ja"] as const;
const snap = (o: Partial<CampaignSnapshot>): CampaignSnapshot => ({ id: "meta", name: "meta campaigns", channel: "meta", roas: 3, prevRoas: 3, spend: 1000, conversions: 10, clicks: 500, budgetDaily: 100, status: "active", ...o });
const channels = [
  snap({}),
  snap({ id: "google", name: "google campaigns", channel: "google", roas: 0.5, budgetDaily: 300 }),
  snap({ id: "tiktok", name: "tiktok campaigns", channel: "tiktok", roas: 0, spend: 400, conversions: 0, clicks: 500 }),
];

test("per channel campaign names are translated", () => {
  const run = runAgent(channels, "suggest");
  const all = [...run.applied, ...run.proposed, ...run.skipped];
  const google = all.find((a) => a.campaignId === "google")!;
  assert.equal(google.channel, "google");
  assert.equal(campaignLabel((k) => t("en", k), google), "Google campaigns");
  assert.equal(campaignLabel((k) => t("ar", k), google), "حملات جوجل");
  assert.equal(campaignLabel((k) => t("ja", k), google), "Googleのキャンペーン");
  // Named campaigns keep their own name; the portfolio is translated.
  assert.equal(campaignLabel((k) => t("ar", k), { campaignId: "c1", campaignName: "Summer sale", channel: "meta" }), "Summer sale");
  assert.equal(campaignLabel((k) => t("ja", k), { campaignId: "portfolio", campaignName: "Portfolio" }), "ポートフォリオ");
});

test("reallocation reads as more or less with formatted amounts, no signed numbers", () => {
  const run = runAgent(channels, "suggest");
  const realloc = [...run.applied, ...run.proposed].find((a) => a.type === "reallocate")!;
  assert.ok(realloc.shifts && realloc.shifts.length >= 2);
  assert.doesNotMatch(realloc.rationale, /[+-]\d/);
  for (const loc of LOCALES) {
    const text = rationaleText((k) => t(loc, k), realloc);
    assert.doesNotMatch(text, /\{\w+\}|[+\-–—]\d/);
    assert.match(text, /\$\d/);
    assert.doesNotMatch(text, /google campaigns|meta campaigns/);
  }
  assert.match(rationaleText((k) => t("ar", k), realloc), /زيادة/);
  assert.match(rationaleText((k) => t("ar", k), realloc), /خفض/);
});

test("spend and guardrail amounts are shown as money", () => {
  const run = runAgent(channels, "suggest");
  const alert = [...run.applied, ...run.proposed].find((a) => a.type === "alert")!;
  for (const loc of LOCALES) assert.match(rationaleText((k) => t(loc, k), alert), /\$400/);
  const up = evaluateCampaign(snap({ roas: 6, prevRoas: 6 }), DEFAULT_POLICY)[0];
  const capped = applyGuardrails(up, snap({}), { ...DEFAULT_GUARDRAILS, maxDailyBudget: 105 });
  for (const loc of LOCALES) assert.ok(notesText((k) => t(loc, k), capped.action).some((n) => n.includes(money(105))));
  assert.equal(money(1250), "$1,250");
});

test("the budget line uses the money format, not a hard coded dollar sign", () => {
  const src = readFileSync("components/agents/AgentsClient.tsx", "utf8");
  assert.doesNotMatch(src, /\$\{a\.(from|to)Budget\}|>\$\{/);
  assert.match(src, /money\(a\.fromBudget\)/);
  assert.match(src, /campaignLabel\(t, a\)/);
  for (const loc of LOCALES) for (const k of ["agents.channelCampaigns", "agents.shiftMore", "agents.shiftLess", "agents.budgetTo", "agents.listSep"]) {
    assert.notEqual(t(loc, k), k, `${loc} ${k} missing`);
    assert.doesNotMatch(t(loc, k), /[-–—]/);
  }
});
