import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OPENAPI_SPEC_PATH, SWAGGER_UI_BUNDLE, SWAGGER_UI_CSS, SWAGGER_UI_VERSION } from "../lib/api/swagger";
import { SWAGGER_CDN } from "../lib/security/csp.mjs";

test("Swagger UI is pinned to an exact version", () => {
  assert.match(SWAGGER_UI_VERSION, /^\d+\.\d+\.\d+$/);
  for (const url of [SWAGGER_UI_CSS.href, SWAGGER_UI_BUNDLE.src]) {
    assert.ok(url.includes(`swagger-ui-dist@${SWAGGER_UI_VERSION}/`), url);
    assert.ok(url.startsWith(`${SWAGGER_CDN}/`), "served from the CDN the CSP allows");
  }
});

test("Swagger UI assets carry sha384 integrity hashes", () => {
  for (const sri of [SWAGGER_UI_CSS.integrity, SWAGGER_UI_BUNDLE.integrity]) {
    assert.match(sri, /^sha384-[A-Za-z0-9+/]{64}$/);
  }
});

test("api docs page applies integrity and cross origin to both assets", () => {
  const src = readFileSync(join(process.cwd(), "app/api-docs/page.tsx"), "utf8");
  assert.ok(src.includes("link.integrity = SWAGGER_UI_CSS.integrity"));
  assert.ok(src.includes("script.integrity = SWAGGER_UI_BUNDLE.integrity"));
  assert.equal((src.match(/crossOrigin = "anonymous"/g) ?? []).length, 2);
  assert.ok(!src.includes("swagger-ui-dist@5/"), "no floating major version");
});

test("api docs point at the served OpenAPI route", () => {
  assert.equal(OPENAPI_SPEC_PATH, "/api/v1/openapi.json");
  const route = readFileSync(join(process.cwd(), "app/api/v1/openapi.json/route.ts"), "utf8");
  assert.ok(route.length > 0);
});
