import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AD_CHANNELS, getChannelAdapter } from "../lib/channels/registry";
import { MESSAGING_PROVIDERS, getMessagingAdapter } from "../lib/messaging/registry";
import { getGA4Summary } from "../lib/analytics-engine/ga4";

// The docs must not claim a live integration the code does not have.
const doc = readFileSync(new URL("../docs/INTEGRATIONS.md", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const row = (label: string) => doc.split("\n").find((l) => l.startsWith("|") && l.includes(label)) ?? "";

test("every ad channel is documented as sandbox, and the registry serves the sandbox", () => {
  for (const c of AD_CHANNELS) {
    assert.match(row(c.label), /Sandbox only/, c.label);
    assert.equal(getChannelAdapter(c.id).constructor.name, "MockChannelAdapter");
  }
});

test("every messaging provider is documented as sandbox, and the registry serves the sandbox", () => {
  for (const p of MESSAGING_PROVIDERS) {
    const name = p.label.replace(/ \(.*\)$/, "");
    assert.match(row(name), /Sandbox only/, name);
    assert.equal(getMessagingAdapter(p.id).provider, "mock");
  }
});

test("billing is documented as not implemented, README does not promise live providers", () => {
  assert.match(row("Stripe"), /Not implemented/);
  assert.doesNotMatch(readme, /real providers activate when you add\s+credentials/);
});

test("GA4 env set: analytics keeps working on the labeled sample (no network)", async () => {
  const saved = { p: process.env.GA4_PROPERTY_ID, c: process.env.GA4_CREDENTIALS_JSON };
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; throw new Error("network disabled"); }) as typeof fetch;
  process.env.GA4_PROPERTY_ID = "placeholder";
  process.env.GA4_CREDENTIALS_JSON = "placeholder";
  try {
    const s = await getGA4Summary();
    assert.equal(s.source, "mock");
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = realFetch;
    if (saved.p === undefined) delete process.env.GA4_PROPERTY_ID; else process.env.GA4_PROPERTY_ID = saved.p;
    if (saved.c === undefined) delete process.env.GA4_CREDENTIALS_JSON; else process.env.GA4_CREDENTIALS_JSON = saved.c;
  }
});
