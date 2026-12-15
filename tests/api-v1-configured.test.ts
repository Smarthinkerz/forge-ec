import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

// Configured deployment (database env present). Environment values are fake
// placeholders and global fetch is replaced, so no request leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound = 0;

type Handler = (req: Request) => Promise<Response>;
let health: Handler, campaigns: Handler, sustainability: Handler, reset: () => void;

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "placeholder";
  globalThis.fetch = (async () => { outbound++; throw new Error("network disabled in tests"); }) as typeof fetch;
  ({ GET: health } = await import("../app/api/v1/health/route"));
  ({ GET: campaigns } = await import("../app/api/v1/campaigns/route"));
  ({ POST: sustainability } = await import("../app/api/v1/sustainability/route"));
  ({ _resetRateLimit: reset } = await import("../lib/security/ratelimit"));
});

after(() => {
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { reset(); outbound = 0; });

const req = (path: string, init: RequestInit = {}) =>
  new Request(`http://localhost${path}`, { ...init, headers: { "x-forwarded-for": "203.0.113.7", ...(init.headers as Record<string, string> | undefined) } });

test("campaigns requires an API key on a configured deployment", async () => {
  const res = await campaigns(req("/api/v1/campaigns"));
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("www-authenticate"), "Bearer");
  assert.equal((await res.json()).error, "unauthorized");
  assert.equal(outbound, 0);
});

test("sustainability requires an API key on a configured deployment", async () => {
  const res = await sustainability(req("/api/v1/sustainability", {
    method: "POST", body: JSON.stringify({ channel: "meta", impressions: 1, conversions: 0 }), headers: { "content-type": "application/json" },
  }));
  assert.equal(res.status, 401);
});

test("a key that cannot be checked during an outage answers 503 with a retry, not 401 or sample data", async () => {
  const res = await campaigns(req("/api/v1/campaigns", { headers: { authorization: "Bearer fec_live_unknown" } }));
  assert.equal(res.status, 503);
  assert.equal(res.headers.get("retry-after"), "30");
  assert.equal(JSON.stringify(await res.json()).includes("demo mode"), false);
});

test("health stays open for uptime checks", async () => {
  const res = await health(req("/api/v1/health"));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).data.authed, false);
});
