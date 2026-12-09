import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t, codeLabel } from "../lib/i18n";

// The campaign builder channel select shows the same translated channel names
// as the draft line and the creative studio, not fixed English product names.
const CHANNELS = ["google", "meta", "tiktok", "pinterest", "amazon"];

test("the channel select uses the translated channel names", () => {
  const src = readFileSync("components/campaigns/CampaignsClient.tsx", "utf8");
  assert.doesNotMatch(src, /label: "Google Ads"/);
  assert.match(src, /codeLabel\(t, "channel", c\)/);
  assert.match(src, /aria-label=\{t\("creative\.channel"\)\}/);
});

test("every builder channel has a name in en, ar and ja matching the creative studio", () => {
  for (const loc of ["en", "ar", "ja"] as const) for (const c of CHANNELS) {
    const v = codeLabel((k) => t(loc, k), "channel", c);
    assert.notEqual(v, c, `${loc} channel.${c} missing`);
    assert.equal(v, t(loc, `creative.channelName.${c}`), `${loc} ${c} differs from the creative studio`);
  }
  assert.equal(codeLabel((k) => t("ar", k), "channel", "google"), "جوجل");
});
