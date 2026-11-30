import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The CI workflow is the release gate the agent relies on before merging.
const ci = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

test("CI audits production dependencies for high and critical advisories", () => {
  assert.match(ci, /npm audit --omit=dev --audit-level=high/);
});

test("CI runs typecheck, lint, tests and build", () => {
  for (const step of ["npm run typecheck", "npm run lint", "npm test", "npm run build"]) assert.ok(ci.includes(step), step);
});
