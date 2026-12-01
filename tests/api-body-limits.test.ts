import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { _resetRateLimit } from "../lib/security/ratelimit";
import { readJsonBody, DEFAULT_MAX_BODY_BYTES } from "../lib/api/body";
import { POST as track } from "../app/api/track/route";
import { POST as storeWebhook } from "../app/api/webhooks/store/route";
import { POST as sustainability } from "../app/api/v1/sustainability/route";

// Demo mode (no database env): handlers run in process; nothing leaves it.
beforeEach(() => _resetRateLimit());

const big = JSON.stringify({ event: "purchase", pad: "x".repeat(DEFAULT_MAX_BODY_BYTES) });

const post = (path: string, body: BodyInit, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost${path}`, {
    method: "POST", body, headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.77", ...headers },
    duplex: "half",
  });

function streamOf(text: string, chunk = 4096): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  let i = 0;
  return new ReadableStream({
    pull(c) { if (i >= bytes.length) return c.close(); c.enqueue(bytes.slice(i, i + chunk)); i += chunk; },
  });
}

test("readJsonBody parses a small body", async () => {
  const r = await readJsonBody(new Request("http://x", { method: "POST", body: "{\"a\":1}" }));
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.body, { a: 1 });
});

test("readJsonBody rejects by declared Content-Length before reading", async () => {
  const req = new Request("http://x", { method: "POST", body: "{}", headers: { "content-length": String(DEFAULT_MAX_BODY_BYTES + 1) } });
  const r = await readJsonBody(req);
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.response.status, 413);
});

test("readJsonBody counts streamed bytes when Content-Length is missing", async () => {
  // @ts-expect-error duplex is required by undici for streamed bodies
  const req = new Request("http://x", { method: "POST", body: streamOf(big), duplex: "half" });
  assert.equal(req.headers.get("content-length"), null);
  const r = await readJsonBody(req);
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.response.status, 413);
});

test("readJsonBody: empty and malformed bodies are 400", async () => {
  for (const body of [undefined, "", "{"]) {
    const r = await readJsonBody(new Request("http://x", { method: "POST", body }));
    assert.equal(r.ok, false, String(body));
    if (!r.ok) assert.equal(r.response.status, 400);
  }
});

for (const [name, handler, path] of [
  ["track", track, "/api/track"],
  ["store webhook", storeWebhook, "/api/webhooks/store"],
  ["v1 sustainability", sustainability, "/api/v1/sustainability"],
] as const) {
  test(`${name}: oversized body is a 413`, async () => {
    const res = await handler(post(path, big));
    assert.equal(res.status, 413);
    assert.equal((await res.json()).error, "payload too large");
  });

  test(`${name}: oversized streamed body without Content-Length is a 413`, async () => {
    const res = await handler(post(path, streamOf(big)));
    assert.equal(res.status, 413);
  });
}

test("normal sized requests still work", async () => {
  assert.equal((await track(post("/api/track", JSON.stringify({ event: "purchase" })))).status, 200);
  const s = await sustainability(post("/api/v1/sustainability", JSON.stringify({ channel: "meta", impressions: 1000, conversions: 5 })));
  assert.equal(s.status, 200);
});
