import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { ChannelAdapter } from "../lib/channels/types";

// Image generation and live ad channels are stubs until they are built (see
// docs/INTEGRATIONS.md). Setting their keys must never break the studio or
// send a request: the studio falls back to the SVG banner, and a channel
// only leaves the sandbox once every credential is present. Store connect
// fields must mask every secret. AI and image keys are placeholders and fetch
// is stubbed, so nothing leaves the process.
const ENV = ["REPLICATE_API_TOKEN", "OPENAI_API_KEY", "ENABLE_OPENAI_IMAGES", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "AI_DEFAULT_PROVIDER"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
const outbound: string[] = [];

before(() => {
  for (const k of ENV) { saved[k] = process.env[k]; delete process.env[k]; }
  globalThis.fetch = (async (input: string | URL | Request) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    throw new Error("network disabled in tests");
  }) as typeof fetch;
});

after(() => {
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

test("image provider: none by default, Replicate with its token, OpenAI images only when enabled", async () => {
  const { getImageProvider } = await import("../lib/creative/providers/image");
  assert.equal(getImageProvider(), null);
  process.env.OPENAI_API_KEY = "placeholder";
  assert.equal(getImageProvider(), null, "an OpenAI text key alone must not switch on image generation");
  process.env.ENABLE_OPENAI_IMAGES = "1";
  assert.equal(getImageProvider()?.name, "openai-images");
  process.env.REPLICATE_API_TOKEN = "placeholder";
  assert.equal(getImageProvider()?.name, "replicate");
  delete process.env.REPLICATE_API_TOKEN; delete process.env.OPENAI_API_KEY; delete process.env.ENABLE_OPENAI_IMAGES;
});

test("generateCreative falls back to the SVG banner when the image provider is a stub", async () => {
  process.env.REPLICATE_API_TOKEN = "placeholder";
  try {
    const { generateCreative } = await import("../lib/creative/generate");
    const c = await generateCreative({ productTitle: "Frankincense oil", productDescription: "Pure resin oil", price: "12", channel: "meta", format: "square" as never });
    assert.ok(c.previewSvg && c.previewSvg.startsWith("<svg"), "SVG banner rendered");
    assert.equal(c.assetUrl, undefined);
    assert.equal(c.provider, "mock", "provider names the copy model, not the failed image stub");
    assert.deepEqual(outbound, []);
  } finally { delete process.env.REPLICATE_API_TOKEN; }
});

test("a live channel adapter needs every credential, and its stub fails loudly instead of faking a launch", async () => {
  const { GoogleAdsAdapter, MetaAdsAdapter, TikTokAdsAdapter, PinterestAdsAdapter, AmazonAdsAdapter } = await import("../lib/channels/real");
  for (const A of [GoogleAdsAdapter, MetaAdsAdapter, TikTokAdsAdapter, PinterestAdsAdapter, AmazonAdsAdapter]) {
    const a: ChannelAdapter = new A();
    const all = Object.fromEntries(a.requiredCredentials.map((k) => [k, "placeholder"]));
    assert.equal(a.isConfigured(all), true, a.channel);
    for (const k of a.requiredCredentials) {
      const missing = { ...all, [k]: "" };
      assert.equal(a.isConfigured(missing), false, `${a.channel} without ${k}`);
    }
    await assert.rejects(a.createCampaign({} as never, all), /not implemented yet/, a.channel);
    await assert.rejects(a.getResults("x", {} as never), /not implemented yet/, a.channel);
  }
  assert.deepEqual(outbound, []);
});

test("store connect fields cover every platform and mask every secret", async () => {
  const { PLATFORMS, CREDENTIAL_FIELDS } = await import("../lib/stores/fields");
  assert.deepEqual(PLATFORMS.map((p) => p.id).sort(), Object.keys(CREDENTIAL_FIELDS).sort());
  for (const [platform, fields] of Object.entries(CREDENTIAL_FIELDS)) {
    const keys = fields.map((f) => f.key);
    assert.equal(new Set(keys).size, keys.length, `${platform} has duplicate keys`);
    for (const f of fields) {
      if (/token|secret|key/i.test(f.key)) assert.equal(f.secret, true, `${platform}.${f.key} must be masked`);
      else assert.notEqual(f.secret, true, `${platform}.${f.key} is not a secret`);
      assert.ok(f.label && f.placeholder, `${platform}.${f.key} label and placeholder`);
      assert.doesNotMatch(f.label, /[–—]/, `${platform}.${f.key} label`);
    }
  }
});
