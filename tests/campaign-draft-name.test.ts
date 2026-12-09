import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { draftCampaign } from "../lib/campaigns/builder";
import { t } from "../lib/i18n";
import { parseCampaignDraft } from "../lib/validation/actions";

// A keyless sample draft gets a neutral placeholder name in the viewer's
// language, and the name can be edited before launch as the sample note says.

test("the sample draft name is a translated placeholder, not an English plan name", async () => {
  for (const loc of ["en", "ar", "ja"] as const) {
    const d = await draftCampaign("spring sale for runners", "meta", "USD", loc);
    assert.equal(d.sample, true);
    assert.equal(d.name, t(loc, "campaigns.draftSampleName"));
    assert.doesNotMatch(d.name, /Prospecting|Retargeting|Lookalike/);
  }
  assert.equal(t("ar", "campaigns.draftSampleName"), "حملة نموذجية");
  assert.equal(t("ja", "campaigns.draftSampleName"), "サンプルキャンペーン");
});

test("the draft name is an editable, labeled field capped like the server", () => {
  const src = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");
  assert.match(src, /value=\{draft\.name\} maxLength=\{120\} aria-label=\{t\("campaigns\.draftName"\)\}/);
  assert.match(src, /setDraft\(\{ \.\.\.draft, name: e\.target\.value \}\)/);
  for (const loc of ["en", "ar", "ja"] as const) {
    assert.notEqual(t(loc, "campaigns.draftName"), "campaigns.draftName");
  }
});

test("an empty edited name is rejected and the error mentions the name", () => {
  const base = { name: "  ", channel: "meta", objective: "conversions", budgetDaily: 50, currency: "USD", audience: "" };
  assert.equal(parseCampaignDraft(base).ok, false);
  assert.equal(parseCampaignDraft({ ...base, name: "Spring runners" }).ok, true);
  assert.match(t("en", "campaigns.launchRejected"), /name/);
  assert.match(t("ar", "campaigns.launchRejected"), /الاسم/);
  assert.match(t("ja", "campaigns.launchRejected"), /名前/);
  for (const loc of ["en", "ar", "ja"] as const) {
    for (const k of ["campaigns.launchRejected", "campaigns.draftSampleName", "campaigns.draftName"]) {
      assert.doesNotMatch(t(loc, k), /[–—]| - /, `${loc} ${k} has a dash`);
    }
  }
});
