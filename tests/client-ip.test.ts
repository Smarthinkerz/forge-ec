import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { clientIpFromHeaders, trustedProxyHops } from "../lib/security/client-ip";
import { clientKey } from "../lib/api/respond";
import { _resetRateLimit } from "../lib/security/ratelimit";
import { GET as health } from "../app/api/v1/health/route";

// No network: route handlers are called directly with Request objects.
const saved = process.env.TRUSTED_PROXY_HOPS;
beforeEach(() => { _resetRateLimit(); delete process.env.TRUSTED_PROXY_HOPS; });
afterEach(() => { if (saved === undefined) delete process.env.TRUSTED_PROXY_HOPS; else process.env.TRUSTED_PROXY_HOPS = saved; });

const h = (init: Record<string, string>) => new Headers(init);

test("a single entry header is used as is", () => {
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "203.0.113.7" })), "203.0.113.7");
});

test("a client supplied leftmost entry is ignored; the proxy added entry wins", () => {
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "1.2.3.4, 203.0.113.7" })), "203.0.113.7");
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "9.9.9.9,8.8.8.8 , 203.0.113.7" })), "203.0.113.7");
});

test("TRUSTED_PROXY_HOPS counts proxies from the right", () => {
  process.env.TRUSTED_PROXY_HOPS = "2";
  assert.equal(trustedProxyHops(), 2);
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.2" })), "203.0.113.7");
  // fewer entries than hops: leftmost
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "203.0.113.7" })), "203.0.113.7");
});

test("invalid TRUSTED_PROXY_HOPS falls back to 1 and is capped", () => {
  for (const v of ["0", "-1", "abc", "1.5", " "]) { process.env.TRUSTED_PROXY_HOPS = v; assert.equal(trustedProxyHops(), 1, v); }
  process.env.TRUSTED_PROXY_HOPS = "999";
  assert.equal(trustedProxyHops(), 10);
});

test("falls back to x-real-ip, then anon; junk values are rejected", () => {
  assert.equal(clientIpFromHeaders(h({ "x-real-ip": "198.51.100.1" })), "198.51.100.1");
  assert.equal(clientIpFromHeaders(h({})), "anon");
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "<script>" })), "anon");
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "a".repeat(500) })), "anon");
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": "2001:db8::1" })), "2001:db8::1");
});

test("clientKey uses the trusted entry", () => {
  const r = new Request("http://localhost/x", { headers: { "x-forwarded-for": "evil, 203.0.113.7" } });
  assert.equal(clientKey(r), "203.0.113.7");
});

test("rotating a forged leftmost entry does not escape the API rate limit", async () => {
  const call = (i: number) => health(new Request("http://localhost/api/v1/health", { headers: { "x-forwarded-for": `10.9.${i >> 8}.${i & 255}, 203.0.113.50` } }));
  for (let i = 0; i < 60; i++) assert.equal((await call(i)).status, 200);
  assert.equal((await call(999)).status, 429);
});
