import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOCALES, t } from "../lib/i18n";

// Approving or dismissing an agent proposal removed the row under keyboard
// focus with no announcement, and the icon buttons were all named just
// "Approve" or "Dismiss". The simulated A/B test and the budget split also
// appeared silently.

const KEYS = ["a11y.approved", "a11y.dismissed", "a11y.abReady", "a11y.splitReady"];

test("decision and result announcements exist in every locale without dashes", () => {
  for (const loc of LOCALES) {
    for (const k of KEYS) {
      const v = t(loc, k);
      assert.notEqual(v, k, `${loc} ${k} missing`);
      assert.doesNotMatch(v, /[-‐-―]/, `${loc} ${k} has a dash`);
      if (loc !== "en") assert.notEqual(v, t("en", k), `${loc} ${k} not translated`);
    }
    assert.match(t(loc, "a11y.approved"), /\{name\}/);
    assert.match(t(loc, "a11y.dismissed"), /\{name\}/);
  }
});

test("agent approve and dismiss buttons are named per row, announce, and move focus", () => {
  const src = readFileSync("components/agents/AgentsClient.tsx", "utf8");
  assert.ok(src.includes('aria-label={`${t("agents.approve")}: ${rowName}`}'));
  assert.ok(src.includes('aria-label={`${t("agents.dismiss")}: ${rowName}`}'));
  assert.ok(src.includes('onApprove={() => decide(a, "approved")}'));
  assert.ok(src.includes('onDismiss={() => decide(a, "dismissed")}'));
  assert.ok(src.includes('"a11y.approved" : "a11y.dismissed"'));
  // focus target chain: next pending row, then a results heading, then the summary
  assert.ok(src.includes('querySelector<HTMLElement>("[data-decide]")'));
  assert.ok(src.includes("data-results-heading tabIndex={-1}"));
  assert.ok(src.includes("data-results-summary tabIndex={-1}"));
  assert.ok(src.includes("ref={resultsRef}"));
});

test("simulated A/B test and budget split announce their result", () => {
  const creative = readFileSync("components/creative/CreativeClient.tsx", "utf8");
  assert.ok(creative.includes('setAnnounce(t("a11y.abReady"))'));
  const campaigns = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");
  assert.ok(campaigns.includes('setAnnounce(t("a11y.splitReady"))'));
  assert.equal(campaigns.split("<LiveStatus message={announce} />").length - 1, 2);
});
