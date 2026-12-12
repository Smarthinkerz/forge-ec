import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Screen reader names and keyboard access found by an axe-core pass at 390px.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("campaign builder textarea has an accessible name", () => {
  assert.match(read("components/campaigns/CampaignsClient.tsx"), /<textarea value=\{text\}.*aria-label=\{t\("campaigns\.nlBuilder"\)\}/);
});

test("attribution model select has an accessible name", () => {
  assert.match(read("components/analytics/AnalyticsClient.tsx"), /<select value=\{model\}.*aria-label=\{t\("analytics\.attribution"\)\}/);
});

test("insight label text keeps full contrast", () => {
  assert.doesNotMatch(read("components/analytics/AnalyticsClient.tsx"), /text-dim\/80/);
});

test("dashboard campaign table scroll region is keyboard reachable and named", () => {
  assert.match(read("app/(app)/dashboard/page.tsx"), /<div className="overflow-x-auto" tabIndex=\{0\} role="region" aria-label=\{t\(locale, "dash\.topCampaigns"\)\}>/);
});

test("agent rule caption keeps full contrast", () => {
  assert.doesNotMatch(read("components/agents/AgentsClient.tsx"), /text-dim\/70/);
});
