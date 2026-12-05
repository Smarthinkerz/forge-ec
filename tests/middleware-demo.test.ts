import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

// Demo mode: no Supabase env. The middleware must pass every request through
// untouched and never call the network.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound = 0;
let updateSession: (req: NextRequest) => Promise<Response>;

before(async () => {
  for (const k of ENV) { saved[k] = process.env[k]; delete process.env[k]; }
  globalThis.fetch = (async () => { outbound++; throw new Error("network disabled in tests"); }) as typeof fetch;
  ({ updateSession } = await import("../lib/supabase/middleware"));
});

after(() => {
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] !== undefined) process.env[k] = saved[k]; }
});

test("demo mode passes requests through without cookies or network", async () => {
  const req = new NextRequest("http://localhost/dashboard", { headers: { cookie: "sb-x-auth-token=junk" } });
  const res = await updateSession(req);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-middleware-next"), "1");
  assert.equal(res.headers.get("set-cookie"), null);
  assert.equal(outbound, 0);
});
