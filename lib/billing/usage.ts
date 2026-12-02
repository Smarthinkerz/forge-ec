// Usage metering. Reads the org's plan and real counts from the database when
// connected, else demo. supabase-js returns errors instead of throwing, so
// every query reads { error }: a failed read is reported as unavailable rather
// than shown as sample data or as zero usage.
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Usage } from "@/lib/billing/entitlements";
import { PLANS, type PlanId } from "@/lib/billing/plans";

const DEMO_USAGE: Usage = { stores: 1, channels: 2, campaigns: 4, aiCredits: 180, seats: 1 };
const NO_USAGE: Usage = { stores: 0, channels: 0, campaigns: 0, aiCredits: 0, seats: 0 };

export interface BillingState {
  plan: PlanId;
  usage: Usage;
  isReal: boolean;
  /** True when the org is real but its plan or usage could not be read. */
  unavailable?: boolean;
}

type Db = Pick<SupabaseClient, "from">;

function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && PLANS.some((p) => p.id === v);
}

/** Read the org's plan and usage. Throws on any database error. */
export async function loadBillingState(db: Db, orgId: string): Promise<BillingState> {
  const count = async (table: string, column = "id", action?: string) => {
    let q = db.from(table).select(column, { count: "exact", head: true }).eq("org_id", orgId);
    if (action) q = q.eq("action", action);
    const { count: n, error } = await q;
    if (error) throw new Error(`billing usage: ${table} count failed`);
    return n ?? 0;
  };
  const orgRow = await db.from("organizations").select("plan").eq("id", orgId).maybeSingle();
  if (orgRow.error) throw new Error("billing usage: organization read failed");
  const rawPlan = (orgRow.data as { plan?: unknown } | null)?.plan;
  const plan: PlanId = isPlanId(rawPlan) ? rawPlan : "free";
  const [stores, channels, campaigns, aiCredits, seats] = await Promise.all([
    count("stores"),
    count("channels"),
    count("campaigns"),
    count("audit_log", "id", "track"),
    count("memberships", "user_id"),
  ]);
  return { plan, usage: { stores, channels, campaigns, aiCredits, seats }, isReal: true };
}

export async function getBillingState(): Promise<BillingState> {
  if (isSupabaseConfigured()) {
    const org = await getOrgContext();
    if (org) {
      try {
        return await loadBillingState(await createClient(), org.orgId);
      } catch {
        return { plan: "free", usage: NO_USAGE, isReal: true, unavailable: true };
      }
    }
  }
  return { plan: "growth", usage: DEMO_USAGE, isReal: false };
}
