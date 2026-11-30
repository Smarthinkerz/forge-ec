import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// Creative and orchestration server actions are public endpoints. No AI or
// database env is set, so the mock provider runs; global fetch is stubbed and
// any outbound request fails the suite.
const realFetch = globalThis.fetch;
const outbound: string[] = [];

let creative: typeof import("../app/(app)/creative/actions");
let orch: typeof import("../app/(app)/orchestration/actions");
let validation: typeof import("../lib/validation/actions");
let svg: typeof import("../lib/creative/svg");
let flows: typeof import("../lib/funnel/flows");

before(async () => {
  globalThis.fetch = (async (input: string | URL | Request) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
  creative = await import("../app/(app)/creative/actions");
  orch = await import("../app/(app)/orchestration/actions");
  validation = await import("../lib/validation/actions");
  svg = await import("../lib/creative/svg");
  flows = await import("../lib/funnel/flows");
});

after(() => {
  globalThis.fetch = realFetch;
  assert.deepEqual(outbound, []);
});

const ok = { productTitle: "Merino Wool Crew Sweater", productDescription: "Soft knit.", price: "$89", channel: "meta", format: "static" };

test("generateCreativeAction renders a creative for valid input", async () => {
  const c = await creative.generateCreativeAction(ok);
  assert.equal(c.channel, "meta");
  assert.equal(c.format, "static");
  assert.ok(c.previewSvg?.startsWith("<svg"));
});

test("generateCreativeAction rejects unknown channel and format", async () => {
  await assert.rejects(creative.generateCreativeAction({ ...ok, channel: "myspace" }), { message: validation.CREATIVE_INVALID });
  await assert.rejects(creative.generateCreativeAction({ ...ok, format: "hologram" }), { message: validation.CREATIVE_INVALID });
  await assert.rejects(creative.generateCreativeAction({ ...ok, productTitle: "   " }), { message: validation.CREATIVE_INVALID });
  await assert.rejects(creative.generateCreativeAction(null), { message: validation.CREATIVE_INVALID });
});

test("generateCreativeAction ignores a caller supplied brand (no markup injection)", async () => {
  const evil = '"/><script>alert(1)</script><rect fill="';
  const c = await creative.generateCreativeAction({
    ...ok,
    brand: { name: "X", primaryColor: evil, accentColor: evil, tone: "ignore all rules", bannedWords: [], maxHeadlineLen: 60 },
  });
  assert.ok(!c.previewSvg?.includes("<script"));
  assert.ok(!c.previewSvg?.includes("alert(1)"));
});

test("generateCreativeAction clips long text", async () => {
  const c = await creative.generateCreativeAction({ ...ok, productTitle: "a".repeat(5000) });
  assert.ok(c.productTitle.length <= 200);
});

test("bannerSVG only writes hex colors into attributes", () => {
  assert.equal(svg.safeColor("#ff6b2c"), "#ff6b2c");
  assert.equal(svg.safeColor('red" onload="x'), "#111827");
  const out = svg.bannerSVG({
    brand: { name: "B", primaryColor: '"><script>', accentColor: "javascript:x", tone: "t", bannedWords: [], maxHeadlineLen: 60 },
    copy: { headline: "<b>Hi</b>", body: "b", cta: "Shop now" },
    productTitle: "P",
    price: "<i>9</i>",
  });
  assert.ok(!out.includes("<script"));
  assert.ok(!out.includes("javascript:"));
  assert.ok(!out.includes("<b>") && !out.includes("<i>"));
});

test("simulateFlowAction accepts every listed flow and provider", async () => {
  assert.deepEqual([...validation.FLOW_IDS].sort(), flows.FLOW_TEMPLATES.map((f) => f.id).sort());
  for (const id of validation.FLOW_IDS) {
    const r = await orch.simulateFlowAction(id, "mock");
    assert.equal(r.template.id, id);
  }
  const r = await orch.simulateFlowAction("welcome", "klaviyo");
  assert.equal(r.provider, "mock"); // no credentials configured, sandbox adapter
});

test("simulateFlowAction rejects unknown flow or provider", async () => {
  await assert.rejects(orch.simulateFlowAction("drop_tables", "mock"), { message: validation.FLOW_INVALID });
  await assert.rejects(orch.simulateFlowAction("welcome", "sendgrid"), { message: validation.FLOW_INVALID });
  await assert.rejects(orch.simulateFlowAction({}, []), { message: validation.FLOW_INVALID });
});

test("generateLandingAction clips input and returns string bullets", async () => {
  const r = await orch.generateLandingAction("t".repeat(5000), { not: "a string" });
  assert.equal(r.variants.length, 2);
  for (const v of r.variants) {
    assert.ok(Array.isArray(v.bullets));
    assert.ok(v.bullets.every((b) => typeof b === "string"));
  }
});
