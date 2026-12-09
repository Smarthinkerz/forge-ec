import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { draftCampaign, campaignDraftSystem } from "../lib/campaigns/builder";

// The natural language campaign builder writes the draft name and audience in
// the viewer's interface language instead of always in English.

test("the draft instructions name the viewer's language and keep objective codes", () => {
  assert.match(campaignDraftSystem("ar"), /in Arabic/);
  assert.match(campaignDraftSystem("ja"), /in Japanese/);
  assert.match(campaignDraftSystem(), /in English/);
  assert.match(campaignDraftSystem("xx" as never), /in English/);
  for (const loc of ["en", "ar", "ja"] as const) {
    assert.match(campaignDraftSystem(loc), /conversions, traffic, awareness, catalog_sales/);
    assert.doesNotMatch(campaignDraftSystem(loc), /paid-media/);
  }
});

test("the draft action passes the request language", () => {
  const src = readFileSync("app/(app)/campaigns/actions.ts", "utf8");
  assert.match(src, /const language = await requestLocale\(\)/);
  assert.match(src, /draftCampaign\(text, channel as AdChannel, "USD", language\)/);
});

test("the keyless draft still works with a language (no outbound request)", async () => {
  const d = await draftCampaign("spring sale for runners", "meta", "USD", "ja");
  assert.equal(d.sample, true);
  assert.equal(d.channel, "meta");
});
