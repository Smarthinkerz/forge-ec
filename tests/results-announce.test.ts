import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import "./react-global";
import { LiveStatus } from "../components/ui/LiveStatus";
import { LOCALES, t } from "../lib/i18n";

// AI results appeared below the button with no announcement, so screen
// reader users did not know a draft, creative or agent run had arrived.

test("LiveStatus is a mounted, polite, screen reader only status", () => {
  const empty = renderToStaticMarkup(LiveStatus({ message: "" }));
  assert.match(empty, /role="status"/);
  assert.match(empty, /aria-live="polite"/);
  assert.match(empty, /class="sr-only"/);
  assert.match(renderToStaticMarkup(LiveStatus({ message: "Ready" })), />Ready</);
});

const KEYS = ["a11y.creativeReady", "a11y.agentReady", "a11y.draftReady", "a11y.launchDone", "a11y.flowReady", "a11y.landingReady"];

test("announcements are translated in every locale without dashes", () => {
  for (const loc of LOCALES) {
    for (const k of KEYS) {
      const v = t(loc, k);
      assert.notEqual(v, k, `${loc} ${k} missing`);
      assert.doesNotMatch(v, /[-‐-―]/, `${loc} ${k} has a dash`);
      if (loc !== "en") assert.notEqual(v, t("en", k), `${loc} ${k} not translated`);
    }
  }
});

test("each AI screen clears, then sets its announcement and renders the region", () => {
  const cases: [string, string[]][] = [
    ["components/creative/CreativeClient.tsx", ["a11y.creativeReady"]],
    ["components/agents/AgentsClient.tsx", ["a11y.agentReady"]],
    ["components/campaigns/CampaignsClient.tsx", ["a11y.draftReady", "a11y.launchDone"]],
    ["components/funnel/OrchestrationClient.tsx", ["a11y.flowReady", "a11y.landingReady"]],
  ];
  for (const [f, keys] of cases) {
    const src = readFileSync(f, "utf8");
    for (const k of keys) assert.ok(src.includes(`setAnnounce(t("${k}"))`), `${f} ${k}`);
    const regions = src.split("<LiveStatus message={announce} />").length - 1;
    const clears = src.split('setAnnounce("")').length - 1;
    assert.ok(regions >= 1, `${f} renders LiveStatus`);
    assert.ok(clears >= keys.length, `${f} clears before each run`);
  }
});
