import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";
import { runAgent } from "../lib/agents/engine";
import { applyGuardrails } from "../lib/agents/guardrails";
import { evaluateCampaign } from "../lib/agents/rules";
import { rationaleText, ruleName, notesText, skipText, summaryText, AGENT_RULES } from "../lib/agents/text";
import { DEFAULT_POLICY, DEFAULT_GUARDRAILS, type CampaignSnapshot } from "../lib/agents/types";

// The Agents screen must read in the viewer's language: rationale, guardrail
// notes, skip reasons, the run summary and rule names, with no dash characters.
const LOCALES = ["en", "ar", "ja"] as const;
const snap = (o: Partial<CampaignSnapshot>): CampaignSnapshot => ({ id: "x", name: "X", channel: "meta", roas: 1, prevRoas: 1, spend: 1000, conversions: 10, clicks: 500, budgetDaily: 100, status: "active", ...o });
const camps = [
  snap({ id: "a", name: "Loser", roas: 0.9 }),
  snap({ id: "b", name: "Winner", roas: 6.2, prevRoas: 6 }),
  snap({ id: "c", name: "Broken", roas: 0, spend: 400, conversions: 0, clicks: 500 }),
  snap({ id: "d", name: "Soft", roas: 2, prevRoas: 2.4 }),
];

test("every rule has a translated rationale and name in en, ar and ja without dashes", () => {
  for (const loc of LOCALES) for (const r of AGENT_RULES) for (const k of [`agents.r.${r}`, `agents.ruleName.${r}`]) {
    const v = t(loc, k);
    assert.notEqual(v, k, `${loc} ${k} missing`);
    if (loc !== "en") assert.notEqual(v, t("en", k), `${loc} ${k} untranslated`);
    assert.doesNotMatch(v, /[-–—]/, `${loc} ${k} has a dash`);
  }
});

test("rationale templates are filled with the rule values in each language", () => {
  const run = runAgent(camps, "suggest");
  const all = [...run.applied, ...run.proposed, ...run.skipped];
  assert.deepEqual(new Set(all.map((a) => a.rule)), new Set(AGENT_RULES));
  for (const loc of LOCALES) {
    const tr = (k: string) => t(loc, k);
    for (const a of all) {
      const text = rationaleText(tr, a);
      assert.doesNotMatch(text, /\{\w+\}/, `${loc} ${a.rule} unfilled: ${text}`);
      if (loc !== "en") assert.notEqual(text, a.rationale);
      assert.notEqual(ruleName(tr, a.rule), a.rule);
    }
    const sum = summaryText(tr, run);
    assert.doesNotMatch(sum, /\{\w+\}|[-–—]/);
    assert.match(sum, new RegExp(String(run.proposed.length)));
  }
  assert.match(rationaleText((k) => t("ar", k), all.find((a) => a.rule === "roas-below-pause-threshold")!), /0\.90x/);
});

test("guardrail notes and skip reasons carry codes and translate", () => {
  const up = evaluateCampaign(camps[1], DEFAULT_POLICY)[0];
  const clamped = applyGuardrails(up, camps[1], { ...DEFAULT_GUARDRAILS, maxChangePct: 0.1, maxDailyBudget: 105 });
  assert.deepEqual(clamped.action.noteCodes?.map((n) => n.code), ["clampUp", "capMax"]);
  const vetoed = applyGuardrails(up, camps[1], { ...DEFAULT_GUARDRAILS, cooldownActedIds: ["b"] });
  assert.equal(vetoed.code, "cooldown");
  const run = runAgent([camps[1]], "suggest", DEFAULT_POLICY, { ...DEFAULT_GUARDRAILS, cooldownActedIds: ["b"] });
  for (const loc of LOCALES) {
    const tr = (k: string) => t(loc, k);
    for (const n of notesText(tr, clamped.action)) assert.doesNotMatch(n, /\{\w+\}|[-–—]|^clamp|^cap/);
    const sk = skipText(tr, run.skipped[0]);
    assert.ok(sk && sk !== `agents.skip.cooldown`);
    assert.doesNotMatch(sk!, /[-–—]/);
  }
  for (const a of [...run.skipped, clamped.action]) for (const n of a.notes ?? []) assert.doesNotMatch(n, /[-–—]/);
});

test("the Agents screen renders the translated helpers, not raw English fields", () => {
  const src = readFileSync("components/agents/AgentsClient.tsx", "utf8");
  for (const fn of ["rationaleText(", "summaryText(", "notesText(", "skipText(", "ruleName("]) assert.ok(src.includes(fn), fn);
  assert.doesNotMatch(src, /\{a\.rationale\}|\{run\.summary\}|\{a\.skipReason\}/);
  assert.match(src, /campaignLabel\(t, a\)/); // translates the portfolio and per channel names
  for (const loc of LOCALES) assert.doesNotMatch(t(loc, "agents.perDay") + t(loc, "agents.rule") + t(loc, "agents.conf"), /[-–—]/);
});
