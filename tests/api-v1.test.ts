import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { _resetRateLimit } from "../lib/security/ratelimit";
import { GET as health } from "../app/api/v1/health/route";
import { GET as campaigns } from "../app/api/v1/campaigns/route";
import { POST as sustainability } from "../app/api/v1/sustainability/route";
import { GET as openapi } from "../app/api/v1/openapi.json/route";

// Demo mode (no database env): route handlers are called directly with
// Request objects; nothing leaves the process.
beforeEach(() => _resetRateLimit());

const req = (path: string, init: RequestInit & { ip?: string } = {}) =>
  new Request(`http://localhost${path}`, { ...init, headers: { "x-forwarded-for": init.ip ?? "203.0.113.7", ...(init.headers as Record<string, string> | undefined) } });

test("health reports ok and unauthenticated in demo mode", async () => {
  const res = await health(req("/api/v1/health"));
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).data, { status: "ok", version: "1.0.0", authed: false });
});

test("an API key is ignored without a database (no org data is exposed)", async () => {
  const res = await campaigns(req("/api/v1/campaigns", { headers: { authorization: "Bearer fec_live_fake" } }));
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(body.data) && body.data.length > 0);
  assert.match(body.note, /demo mode/);
});

test("requests are rate limited per client IP", async () => {
  for (let i = 0; i < 60; i++) assert.equal((await health(req("/api/v1/health"))).status, 200);
  const limited = await health(req("/api/v1/health"));
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  assert.equal((await health(req("/api/v1/health", { ip: "198.51.100.9" }))).status, 200);
});

test("sustainability validates its body", async () => {
  const post = (body: string) => sustainability(req("/api/v1/sustainability", { method: "POST", body, headers: { "content-type": "application/json" } }));
  assert.equal((await post("not json")).status, 400);
  assert.equal((await post(JSON.stringify({ channel: "meta", impressions: -1, conversions: 0 }))).status, 422);
  const ok = await post(JSON.stringify({ channel: "meta", impressions: 10000, conversions: 12 }));
  assert.equal(ok.status, 200);
  assert.ok((await ok.json()).data);
});

test("openapi spec lists the public endpoints", async () => {
  const spec = await (await openapi()).json();
  assert.deepEqual(Object.keys(spec.paths).sort(), ["/campaigns", "/health", "/sustainability"]);
});
