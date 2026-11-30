import { test } from "node:test";
import assert from "node:assert/strict";
import { cspHeaders, enforcedCsp, reportOnlyCsp, SWAGGER_CDN } from "../lib/security/csp.mjs";
import nextConfig from "../next.config.mjs";

function directives(policy: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) map.set(name, values);
  }
  return map;
}

test("enforced CSP blocks framing, plugins and base hijacking only", () => {
  const d = directives(enforcedCsp());
  assert.deepEqual(d.get("frame-ancestors"), ["'none'"]);
  assert.deepEqual(d.get("object-src"), ["'none'"]);
  assert.deepEqual(d.get("base-uri"), ["'self'"]);
  assert.equal(d.has("script-src"), false, "script-src stays report only until verified");
});

test("report only CSP allows the Swagger CDN and the Supabase origin", () => {
  const d = directives(reportOnlyCsp({ supabaseUrl: "https://abc.supabase.co/some/path" }));
  assert.deepEqual(d.get("default-src"), ["'self'"]);
  assert.ok(d.get("script-src")?.includes(SWAGGER_CDN));
  assert.ok(d.get("style-src")?.includes(SWAGGER_CDN));
  assert.ok(d.get("connect-src")?.includes("https://abc.supabase.co"));
  assert.ok(d.get("connect-src")?.includes("wss://abc.supabase.co"));
  assert.equal(d.get("script-src")?.includes("'unsafe-eval'"), false);
});

test("report only CSP ignores a missing or invalid Supabase URL", () => {
  for (const supabaseUrl of [undefined, "", "not a url"]) {
    const d = directives(reportOnlyCsp({ supabaseUrl }));
    assert.deepEqual(d.get("connect-src"), ["'self'"]);
  }
});

test("dev mode allows eval and websockets for hot reload", () => {
  const d = directives(reportOnlyCsp({ dev: true }));
  assert.ok(d.get("script-src")?.includes("'unsafe-eval'"));
  assert.ok(d.get("connect-src")?.includes("ws:"));
});

test("next.config sends both CSP headers on every route", async () => {
  const rules = await nextConfig.headers!();
  const all = rules.find((r) => r.source === "/(.*)");
  assert.ok(all, "catch all header rule exists");
  const keys = all.headers.map((h) => h.key);
  assert.ok(keys.includes("Content-Security-Policy"));
  assert.ok(keys.includes("Content-Security-Policy-Report-Only"));
  assert.ok(keys.includes("X-Frame-Options"));
  assert.equal(cspHeaders().length, 2);
});
