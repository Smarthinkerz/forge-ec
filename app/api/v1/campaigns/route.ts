import { NextResponse } from "next/server";
import { gate, ok } from "@/lib/api/respond";
import { demoCampaigns } from "@/lib/demo";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { log } from "@/lib/observability/logger";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const g = await gate(req, 60, { requireKey: true }); if (g.error) return g.error;
  const { orgId, demo } = g.ctx!;
  if (orgId && isAdminConfigured()) {
    // An authenticated org gets its own campaigns or an error, never sample data.
    try {
      const db = createAdminClient();
      const { data, error } = await db.from("campaigns").select("id,name,objective,status,budget_daily,currency").eq("org_id", orgId).limit(100);
      if (error) throw error;
      return ok(data ?? [], false);
    } catch (e) {
      log("error", "api.v1.campaigns.failed", { reason: e instanceof Error ? e.message : "unknown" });
      return NextResponse.json(
        { error: "unavailable", message: "Campaigns could not be loaded. Please try again shortly." },
        { status: 503, headers: { "Retry-After": "30" } },
      );
    }
  }
  return ok(demoCampaigns, demo);
}
