import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../lib/i18n";

// The flow simulator runs on the sandbox messaging adapter (a fixed example
// audience) with typical rates, so its result must be labeled as a sample and
// never shown as projected revenue. Global fetch is stubbed; any outbound
// request fails the suite.
const realFetch = globalThis.fetch;
const outbound: string[] = [];
let orch: typeof import("../app/(app)/orchestration/actions");

before(async () => {
  globalThis.fetch = (async (input: string | URL | Request) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  orch = await import("../app/(app)/orchestration/actions");
});

after(() => {
  globalThis.fetch = realFetch;
  assert.deepEqual(outbound, []);
});

test("sandbox flow simulations are flagged as samples", async () => {
  for (const provider of ["klaviyo", "mailchimp", "twilio", "mock"]) {
    const r = await orch.simulateFlowAction("abandoned_cart", provider);
    assert.equal(r.provider, "mock");
    assert.equal(r.sample, true, provider);
  }
});

test("the flows panel labels samples and hides projected revenue for them", () => {
  const src = readFileSync("components/funnel/OrchestrationClient.tsx", "utf8");
  assert.match(src, /result\.sample && \(/);
  assert.match(src, /\{t\("orch\.flowSampleNote"\)\}/);
  assert.match(src, /t\(result\.sample \? "orch\.exampleRevenue" : "orch\.projectedRevenue"\)/);
  assert.match(src, /result\.sample \? t\("orch\.sandbox"\) : result\.provider/);
});

test("sample flow copy is translated in en, ar and ja without dashes", () => {
  const keys = ["orch.exampleRevenue", "orch.flowSampleBadge", "orch.flowSampleNote", "orch.sandbox", "orch.subtitle"];
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const k of keys) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k} missing`);
      if (locale !== "en") assert.notEqual(v, t("en", k), `${locale} ${k} untranslated`);
      assert.doesNotMatch(v, /[-–—]/, `${locale} ${k} has a dash`);
    }
  }
  // The subtitle no longer promises that connecting a provider goes live.
  assert.doesNotMatch(t("en", "orch.subtitle"), /go live/i);
});
