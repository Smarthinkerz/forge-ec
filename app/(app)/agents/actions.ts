"use server";
import { runAgent } from "@/lib/agents/engine";
import { getAgentSnapshots } from "@/lib/agents/snapshots";
import type { AutonomyLevel, AgentRun } from "@/lib/agents/types";
import { isAdminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { getOrgContext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { authorize } from "@/lib/authz";

export async function runAgentAction(level: AutonomyLevel): Promise<{ run: AgentRun; isReal: boolean; downgraded?: boolean }> {
  // Supervised and autonomous levels apply actions, which needs agent.configure.
  // Members without it get suggestions only.
  let downgraded = false;
  if (level !== "suggest") {
    const authz = await authorize("agent.configure", { allowSignedOutDemo: true });
    if (!authz.allowed) { level = "suggest"; downgraded = true; }
  }
  const { snapshots, isReal } = await getAgentSnapshots();
  const run = runAgent(snapshots, level);

  // Best-effort audit of auto-applied actions when configured.
  if (isSupabaseConfigured() && isAdminConfigured() && run.applied.length) {
    try {
      const org = await getOrgContext();
      if (org) {
        const db = createAdminClient();
        await db.from("audit_log").insert(run.applied.map((a) => ({
          org_id: org.orgId, action: `agent.${a.type}`,
          meta: { campaign: a.campaignName, rule: a.rule, rationale: a.rationale, toBudget: a.toBudget ?? null },
        })));
      }
    } catch { /* non-fatal */ }
  }
  return { run, isReal, ...(downgraded ? { downgraded } : {}) };
}
