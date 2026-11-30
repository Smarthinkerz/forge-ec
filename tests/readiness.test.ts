import { test } from "node:test";
import assert from "node:assert/strict";
import { systemReadiness } from "../lib/system/readiness";

test("demo mode when core env is absent", () => {
  const r = systemReadiness({});
  assert.equal(r.mode, "demo");
  assert.equal(r.coreReady, false);
  assert.ok(r.components.length >= 6);
  assert.ok(r.components.every((c) => ["configured", "demo", "missing"].includes(c.status)));
});

test("live mode when Supabase + providers configured", () => {
  const r = systemReadiness({
    NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "svc",
    ANTHROPIC_API_KEY: "a",
    STRIPE_SECRET_KEY: "sk",
    BILLING_WEBHOOK_SECRET: "shh",
  });
  assert.equal(r.mode, "live");
  assert.equal(r.coreReady, true);
  const ai = r.components.find((c) => c.name === "AI provider")!;
  assert.equal(ai.status, "configured");
  assert.equal(ai.detail, "anthropic");
  const billing = r.components.find((c) => c.name === "billing")!;
  assert.equal(billing.detail, "stripe");
});

test("/api/health reports status and readiness without exposing secret values", async () => {
  const { GET } = await import("../app/api/health/route");
  const prev = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "sentinel-not-a-real-key-7f3a";
  let res: Response;
  try { res = await GET(); } finally { if (prev === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = prev; }
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, "ok");
  assert.equal(typeof body.uptime, "number");
  assert.ok(!Number.isNaN(Date.parse(body.time)));
  assert.ok(["demo", "live"].includes(body.mode));
  assert.ok(Array.isArray(body.components));
  assert.equal(JSON.stringify(body).includes("sentinel-not-a-real-key-7f3a"), false);
});
