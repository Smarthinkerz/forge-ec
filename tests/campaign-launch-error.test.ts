import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t, LOCALES } from "../lib/i18n";

// A rejected launch must tell the user why the draft is still there.
test("launch rejection message exists in every locale, without dash characters", () => {
  for (const l of LOCALES) {
    const msg = t(l, "campaigns.launchRejected");
    assert.ok(msg && msg !== "campaigns.launchRejected" && msg.length > 20, l);
    assert.doesNotMatch(msg, /[‐-―-]/, l);
  }
});

test("campaigns screen shows the message as an alert when a launch is rejected", () => {
  const src = readFileSync(new URL("../components/campaigns/CampaignsClient.tsx", import.meta.url), "utf8");
  assert.match(src, /setLaunchError\(true\)/);
  assert.match(src, /role="alert"[^>]*>\{t\("campaigns\.launchRejected"\)\}/);
});
