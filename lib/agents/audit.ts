// Record the actions an agent run approved, for the org's audit log. The
// agent only recommends changes (nothing is executed on campaigns or ad
// accounts), so each row is marked as a recommendation. supabase-js returns
// errors instead of throwing, so the result reads { error }.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DecidedAction } from "@/lib/agents/types";

type Db = Pick<SupabaseClient, "from">;

export function agentAuditRows(orgId: string, approved: DecidedAction[]) {
  return approved.map((a) => ({
    org_id: orgId,
    action: `agent.${a.type}`,
    meta: { status: "recommended", campaign: a.campaignName, rule: a.rule, rationale: a.rationale, toBudget: a.toBudget ?? null },
  }));
}

/** Insert the rows. True when there was nothing to write or the write succeeded. */
export async function recordAgentAudit(db: Db, orgId: string, approved: DecidedAction[]): Promise<boolean> {
  if (!approved.length) return true;
  try {
    const { error } = await db.from("audit_log").insert(agentAuditRows(orgId, approved));
    return !error;
  } catch {
    return false;
  }
}
