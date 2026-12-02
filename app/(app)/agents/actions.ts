"use server";
import { runAgent } from "@/lib/agents/engine";
import { getAgentSnapshots } from "@/lib/agents/snapshots";
import type { AutonomyLevel, AgentRun } from "@/lib/agents/types";
import { isAdminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { getOrgContext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { authorize } from "@/lib/authz";
import { recordAgentAudit } from "@/lib/agents/audit";

const AUTONOMY_LEVELS: readonly AutonomyLevel[] = ["suggest", "supervised", "autonomous"];

export async function runAgentAction(level: AutonomyLevel): Promise<{ run: AgentRun; isReal: boolean; downgraded?: boolean; audited?: boolean }> {
  // Supervised and autonomous levels apply actions, which needs agent.configure.
  // Members without it get suggestions only.
  if (!AUTONOMY_LEVELS.includes(level)) throw new Error("Unknown autonomy level.");
  let downgraded = false;
  if (level !== "suggest") {
    const authz = await authorize("agent.configure", { allowSignedOutDemo: true });
    if (!authz.allowed) { level = "suggest"; downgraded = true; }
  }
  const { snapshots, isReal, failed } = await getAgentSnapshots();
  // The campaign data could not be read: fail the run (the screen shows a
  // translated error) instead of recommending from nothing or from samples.
  if (failed) throw new Error("Could not load campaign data.");
  const run = runAgent(snapshots, level);

  // Audit of approved recommendations when configured. A failed write does
  // not fail the run (nothing was executed), but it is reported to the caller.
  let audited: boolean | undefined;
  if (isSupabaseConfigured() && isAdminConfigured() && run.applied.length) {
    const org = await getOrgContext().catch(() => null);
    if (org) {
      try {
        audited = await recordAgentAudit(createAdminClient(), org.orgId, run.applied);
      } catch {
        audited = false;
      }
    }
  }
  return { run, isReal, ...(downgraded ? { downgraded } : {}), ...(audited === undefined ? {} : { audited }) };
}
