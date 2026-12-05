import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { GET as openapi } from "../app/api/v1/openapi.json/route";

// Keeps the published API reference honest: every documented path and method
// exists, every public v1 route is documented, and nothing internal (payments,
// webhooks, ingest) is listed. Reads files only; no network.

const V1 = join(process.cwd(), "app/api/v1");
const METHODS = ["get", "post", "put", "patch", "delete"] as const;

async function spec() {
  return (await (await openapi()).json()) as { paths: Record<string, Record<string, unknown>>; servers: { url: string }[] };
}

function routeDirs(): string[] {
  return readdirSync(V1, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "openapi.json" && existsSync(join(V1, d.name, "route.ts")))
    .map((d) => `/${d.name}`)
    .sort();
}

test("spec is served under /api/v1", async () => {
  assert.deepEqual((await spec()).servers, [{ url: "/api/v1" }]);
});

test("every public v1 route is documented and nothing else is", async () => {
  assert.deepEqual(Object.keys((await spec()).paths).sort(), routeDirs());
});

test("every documented method is exported by its route", async () => {
  for (const [path, ops] of Object.entries((await spec()).paths)) {
    const src = readFileSync(join(V1, path.slice(1), "route.ts"), "utf8");
    for (const m of Object.keys(ops)) {
      assert.ok((METHODS as readonly string[]).includes(m), `${path}: unknown method ${m}`);
      assert.match(src, new RegExp(`export\\s+(async\\s+)?(function|const)\\s+${m.toUpperCase()}\\b`), `${path} ${m.toUpperCase()} not exported`);
    }
  }
});

test("internal routes never appear in the public spec", async () => {
  const text = JSON.stringify(await spec());
  for (const internal of ["webhooks", "checkout", "/tap", "/track", "service_role", "SUPABASE"]) {
    assert.ok(!text.includes(internal), `spec mentions ${internal}`);
  }
});
