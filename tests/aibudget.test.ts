import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { decideBudget, ORG_HOURLY_LIMIT, IP_HOURLY_LIMIT, clip, mockForced, runWithMockAI } from "../lib/ai/budget";
import { _resetRateLimit } from "../lib/security/ratelimit";
import { selectProvider } from "../lib/ai/router";

// Pure decision logic only; no provider is called and no network is used.
beforeEach(() => _resetRateLimit());

test("no real provider means nothing to guard", () => {
  assert.deepEqual(decideBudget({ realProviderConfigured: false, dbConfigured: true, orgId: null, ip: "1.1.1.1" }), { useReal: false, reason: "no_provider" });
});

test("signed out visitors on a configured deployment never use paid AI", () => {
  for (let i = 0; i < 5; i++) {
    assert.equal(decideBudget({ realProviderConfigured: true, dbConfigured: true, orgId: null, ip: "1.1.1.1" }).reason, "signed_out");
  }
});

test("members get a per organization hourly quota", () => {
  const input = { realProviderConfigured: true, dbConfigured: true, orgId: "org-a", ip: "x" };
  for (let i = 0; i < ORG_HOURLY_LIMIT; i++) assert.equal(decideBudget(input).useReal, true);
  assert.deepEqual(decideBudget(input), { useReal: false, reason: "over_quota" });
  // Another organization is unaffected.
  assert.equal(decideBudget({ ...input, orgId: "org-b" }).useReal, true);
});

test("open demo deployments get a per IP hourly quota", () => {
  const input = { realProviderConfigured: true, dbConfigured: false, orgId: null, ip: "9.9.9.9" };
  for (let i = 0; i < IP_HOURLY_LIMIT; i++) assert.equal(decideBudget(input).useReal, true);
  assert.equal(decideBudget(input).reason, "over_quota");
  assert.equal(decideBudget({ ...input, ip: "8.8.8.8" }).useReal, true);
});

test("clip bounds prompt input", () => {
  assert.equal(clip("x".repeat(5000)).length, 2000);
  assert.equal(clip(undefined), "");
  assert.equal(clip("abc", 2), "ab");
});

test("forced mock overrides a configured paid provider", async () => {
  const prev = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "test-placeholder";
  try {
    assert.notEqual(selectProvider().name, "mock");
    const inside = await runWithMockAI(async () => ({ forced: mockForced(), name: selectProvider().name }));
    assert.deepEqual(inside, { forced: true, name: "mock" });
    assert.equal(mockForced(), false);
  } finally {
    if (prev === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = prev;
  }
});
