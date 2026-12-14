import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// At 320px in Japanese, Orchestration scrolled sideways by 20px: a select
// sized itself to its longest option (a long product name) and the grid track
// without a base column count grew to fit it. Every select now caps at its
// container width and every responsive grid starts from one shrinkable column.

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

// Billing is left to the payments work listed for Fathi.
const sources = [...files("components"), ...files("app")].filter((f) => !f.includes("billing"));

test("every select is capped to its container width", () => {
  let count = 0;
  for (const f of sources) {
    const src = readFileSync(f, "utf8");
    let i = 0;
    while ((i = src.indexOf("<select", i)) !== -1) {
      const end = src.indexOf(">\n", i);
      const tag = src.slice(i, end === -1 ? undefined : end);
      assert.match(tag, /className="[^"]*\bmax-w-full\b/, `${f}: select without max-w-full`);
      count++;
      i++;
    }
  }
  assert.ok(count >= 10, "selects found");
});

test("responsive grids start from one shrinkable column", () => {
  for (const f of sources) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/className="grid ([^"]*)"/g)) {
      const cls = m[1];
      if (/\b(sm|md|lg|xl):grid-cols-/.test(cls)) {
        assert.match(cls, /(^|\s)grid-cols-\d/, `${f}: "${cls}" has no base column count`);
      }
    }
  }
});

test("labels that wrap a select can shrink inside a wrapping row", () => {
  for (const f of ["components/funnel/OrchestrationClient.tsx", "components/creative/CreativeClient.tsx"]) {
    const src = readFileSync(f, "utf8");
    assert.ok(!src.includes('<label className="text-xs text-dim">'), `${f}: label without min-w-0`);
    assert.ok(src.includes('<label className="min-w-0 max-w-full text-xs text-dim">'));
  }
});
