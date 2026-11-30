import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { _resetRateLimit } from "../lib/security/ratelimit";
import { POST as track } from "../app/api/track/route";
import { POST as storeWebhook } from "../app/api/webhooks/store/route";

// Demo mode (no database env): the route handlers run in process with
// Request objects; nothing leaves the process.
beforeEach(() => _resetRateLimit());

const post = (path: string, body: string, ip = "198.51.100.9") =>
  new NextRequest(`http://localhost${path}`, { method: "POST", body, headers: { "content-type": "application/json", "x-forwarded-for": ip } });

for (const [name, handler, path] of [["track", track, "/api/track"], ["store webhook", storeWebhook, "/api/webhooks/store"]] as const) {
  test(`${name}: malformed json is a 400, not a crash`, async () => {
    for (const body of ["", "{", "not json", "{\"a\":"]) {
      const res = await handler(post(path, body));
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.deepEqual(await res.json(), { error: "invalid json" });
    }
  });

  test(`${name}: rate limited per client after 300 requests`, async () => {
    let last = 0;
    for (let i = 0; i < 301; i++) last = (await handler(post(path, "{", "192.0.2.44"))).status;
    assert.equal(last, 429);
    const other = await handler(post(path, "{", "192.0.2.45"));
    assert.equal(other.status, 400);
  });
}

test("track: demo mode accepts a valid event and says nothing was stored", async () => {
  const res = await track(post("/api/track", JSON.stringify({ event: "purchase" })));
  assert.equal(res.status, 200);
  assert.match(String((await res.json()).note), /demo/);
});

test("track and store webhook: non object bodies are rejected", async () => {
  for (const body of ["null", "[]", "42", "\"x\""]) {
    assert.ok((await track(post("/api/track", body))).status >= 400, `track ${body}`);
    assert.ok((await storeWebhook(post("/api/webhooks/store", body))).status >= 400, `store ${body}`);
  }
});
