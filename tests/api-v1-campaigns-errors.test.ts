import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

// /api/v1/campaigns with a database configured and a key that verifies.
// Env values are placeholders and global fetch is replaced by an in process
// fake of the database, so no request leaves the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
const ORG = "11111111-1111-4111-8111-111111111111";
let campaignsReply: () => Response;
let keysReply: () => Response = () => Response.json({ org_id: ORG });
let seen: string[] = [];

type Handler = (req: Request) => Promise<Response>;
let campaigns: Handler, sustainability: Handler, reset: () => void;

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "placeholder";
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    seen.push(url);
    if (!url.startsWith("https://placeholder.invalid/")) throw new Error("unexpected outbound request");
    if (url.includes("/rest/v1/api_keys")) return keysReply();
    if (url.includes("/rest/v1/campaigns")) return campaignsReply();
    throw new Error("unexpected table");
  }) as typeof fetch;
  ({ GET: campaigns } = await import("../app/api/v1/campaigns/route"));
  ({ POST: sustainability } = await import("../app/api/v1/sustainability/route"));
  ({ _resetRateLimit: reset } = await import("../lib/security/ratelimit"));
});

after(() => {
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

beforeEach(() => { reset(); seen = []; });

const authed = (path: string, init: RequestInit = {}) =>
  new Request(`http://localhost${path}`, {
    ...init,
    headers: { "x-forwarded-for": "203.0.113.7", authorization: "Bearer fec_live_test", ...(init.headers as Record<string, string> | undefined) },
  });

test("an authenticated org gets its own campaigns", async () => {
  const row = { id: "c1", name: "Spring", objective: "sales", status: "active", budget_daily: 20, currency: "USD" };
  campaignsReply = () => Response.json([row]);
  const res = await campaigns(authed("/api/v1/campaigns"));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.data, [row]);
  assert.equal(body.note, undefined);
});

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: `Campaign ${i}` }));

test("campaigns come in a fixed order and one page reads one extra row", async () => {
  campaignsReply = () => Response.json([]);
  const res = await campaigns(authed("/api/v1/campaigns?limit=2&offset=4"));
  assert.deepEqual((await res.json()).paging, { limit: 2, offset: 4, next_offset: null });
  const url = new URL(seen.find((u) => u.includes("/rest/v1/campaigns"))!);
  assert.equal(url.searchParams.get("order"), "created_at.desc,id.asc");
  assert.equal(url.searchParams.get("offset"), "4");
  assert.equal(url.searchParams.get("limit"), "3");
  assert.equal(url.searchParams.get("org_id"), `eq.${ORG}`);
});

test("more campaigns than one page are announced with next_offset", async () => {
  campaignsReply = () => Response.json(rows(101));
  const more = await (await campaigns(authed("/api/v1/campaigns"))).json();
  assert.equal(more.data.length, 100);
  assert.deepEqual(more.paging, { limit: 100, offset: 0, next_offset: 100 });
  campaignsReply = () => Response.json(rows(100));
  const last = await (await campaigns(authed("/api/v1/campaigns"))).json();
  assert.equal(last.data.length, 100);
  assert.equal(last.paging.next_offset, null);
});

test("a bad limit or offset is refused before the database is read", async () => {
  for (const q of ["limit=0", "limit=101", "limit=abc", "limit=", "limit=1.5", "offset=-1", "offset=1000001"]) {
    seen = [];
    const res = await campaigns(authed(`/api/v1/campaigns?${q}`));
    assert.equal(res.status, 422, q);
    assert.ok(!seen.some((u) => u.includes("/rest/v1/campaigns")), q);
  }
});

test("a database error returns 503, never sample campaigns", async () => {
  campaignsReply = () => Response.json({ message: "db down", code: "XX000" }, { status: 500 });
  const res = await campaigns(authed("/api/v1/campaigns"));
  assert.equal(res.status, 503);
  assert.equal(res.headers.get("retry-after"), "30");
  const body = await res.json();
  assert.equal(body.error, "unavailable");
  assert.equal(body.data, undefined);
  assert.ok(seen.every((u) => u.startsWith("https://placeholder.invalid/")));
});

test("a network failure to the database also returns 503", async () => {
  campaignsReply = () => { throw new Error("network down"); };
  const res = await campaigns(authed("/api/v1/campaigns"));
  assert.equal(res.status, 503);
});

test("an unknown key answers 401, a failed key lookup answers 503", async () => {
  try {
    keysReply = () => Response.json([]);
    assert.equal((await campaigns(authed("/api/v1/campaigns"))).status, 401);
    keysReply = () => Response.json({ message: "db down", code: "XX000" }, { status: 500 });
    const res = await campaigns(authed("/api/v1/campaigns"));
    assert.equal(res.status, 503);
    assert.ok(!(await res.text()).includes("db down"));
  } finally { keysReply = () => Response.json({ org_id: ORG }); }
});

test("sustainability rejects oversized and empty fields", async () => {
  const post = (b: unknown) => sustainability(authed("/api/v1/sustainability", {
    method: "POST", body: JSON.stringify(b), headers: { "content-type": "application/json" },
  }));
  assert.equal((await post({ channel: "x".repeat(41), impressions: 1, conversions: 0 })).status, 422);
  assert.equal((await post({ channel: "  ", impressions: 1, conversions: 0 })).status, 422);
  assert.equal((await post({ channel: "meta", impressions: 1e13, conversions: 0 })).status, 422);
  assert.equal((await post({ channel: "meta", impressions: 1000, conversions: 1e13 })).status, 422);
  assert.equal((await post({ channel: "meta", impressions: 1000, conversions: 2 })).status, 200);
});
