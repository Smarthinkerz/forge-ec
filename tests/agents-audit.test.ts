import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { agentAuditRows, recordAgentAudit } from "../lib/agents/audit";
import type { DecidedAction } from "../lib/agents/types";

// In memory stand in for supabase-js. No network.
function fakeDb(mode: "ok" | "error" | "throw") {
  const inserted: unknown[] = [];
  const db = {
    from: (table: string) => ({
      insert: async (rows: unknown) => {
        if (mode === "throw") throw new Error("network");
        if (mode === "error") return { error: { message: "db error" } };
        inserted.push({ table, rows });
        return { error: null };
      },
    }),
  };
  return { db: db as never, inserted };
}

const ORG = "11111111-1111-4111-8111-111111111111";
const action = {
  type: "pause", campaignId: "meta", campaignName: "meta campaigns", risk: "low", confidence: 0.9,
  rule: "roas-below-floor", rationale: "ROAS below floor", decision: "applied",
} as unknown as DecidedAction;

test("rows are scoped to the org and marked as recommendations", () => {
  const [row] = agentAuditRows(ORG, [action]);
  assert.equal(row.org_id, ORG);
  assert.equal(row.action, "agent.pause");
  assert.equal(row.meta.status, "recommended");
  assert.equal(row.meta.toBudget, null);
});

test("a successful write reports true and writes to audit_log", async () => {
  const { db, inserted } = fakeDb("ok");
  assert.equal(await recordAgentAudit(db, ORG, [action]), true);
  assert.equal((inserted[0] as { table: string }).table, "audit_log");
});

test("a database error or thrown error reports false instead of being ignored", async () => {
  assert.equal(await recordAgentAudit(fakeDb("error").db, ORG, [action]), false);
  assert.equal(await recordAgentAudit(fakeDb("throw").db, ORG, [action]), false);
});

test("nothing to record writes nothing", async () => {
  const { db, inserted } = fakeDb("ok");
  assert.equal(await recordAgentAudit(db, ORG, []), true);
  assert.equal(inserted.length, 0);
});

test("runAgentAction uses the checked audit writer", () => {
  const src = readFileSync(new URL("../app/(app)/agents/actions.ts", import.meta.url), "utf8");
  assert.match(src, /audited = await recordAgentAudit\(createAdminClient\(\), org\.orgId, run\.applied\)/);
  assert.doesNotMatch(src, /db\.from\("audit_log"\)\.insert/);
});
