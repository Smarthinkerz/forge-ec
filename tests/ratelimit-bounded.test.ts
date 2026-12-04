import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { rateLimit, MAX_KEYS, _resetRateLimit, _rateLimitSize } from "../lib/security/ratelimit";

beforeEach(() => _resetRateLimit());

test("still limits a single key within its window", () => {
  for (let i = 0; i < 3; i++) assert.equal(rateLimit("api:1.2.3.4", 3).allowed, true);
  const r = rateLimit("api:1.2.3.4", 3);
  assert.equal(r.allowed, false);
  assert.ok(r.resetMs > 0);
});

test("rotating client keys cannot grow memory without bound", () => {
  for (let i = 0; i < MAX_KEYS * 2; i++) rateLimit(`api:10.0.${i >> 8}.${i & 255}-${i}`, 60);
  assert.ok(_rateLimitSize("api") <= MAX_KEYS, `size ${_rateLimitSize("api")}`);
});

test("recently used keys survive eviction and keep their count", () => {
  for (let i = 0; i < 2; i++) rateLimit("api:keep", 2);
  for (let i = 0; i < MAX_KEYS * 1.5; i++) {
    rateLimit(`api:flood-${i}`, 60);
    if (i % 500 === 0) rateLimit("api:keep", 2); // stays recent (blocked hits still refresh order)
  }
  assert.equal(rateLimit("api:keep", 2).allowed, false);
});

test("a flood in one namespace does not evict another namespace", () => {
  const HOUR = 3_600_000;
  for (let i = 0; i < 2; i++) rateLimit("ai:org:o1", 2, HOUR);
  for (let i = 0; i < MAX_KEYS * 1.5; i++) rateLimit(`api:flood-${i}`, 60);
  assert.equal(_rateLimitSize("ai"), 1);
  assert.equal(rateLimit("ai:org:o1", 2, HOUR).allowed, false);
});

test("expired buckets are dropped first when the bound is reached", () => {
  const realNow = Date.now;
  try {
    let now = 1_000_000;
    Date.now = () => now;
    for (let i = 0; i < MAX_KEYS - 1; i++) rateLimit(`api:old-${i}`, 60, 1000);
    now += 5000; // every bucket above has expired
    rateLimit("api:new-a", 60, 1000);
    rateLimit("api:new-b", 60, 1000);
    assert.ok(_rateLimitSize("api") <= 3, `size ${_rateLimitSize("api")}`);
  } finally {
    Date.now = realNow;
  }
});
