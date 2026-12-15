import { NextResponse } from "next/server";
import { gate, ok } from "@/lib/api/respond";
import { readPage, toPage } from "@/lib/api/paging";
import { demoCampaigns } from "@/lib/demo";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { log } from "@/lib/observability/logger";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const g = await gate(req, 60, { requireKey: true }); if (g.error) return g.error;
  const { orgId, demo } = g.ctx!;
  const page = readPage(new URL(req.url).searchParams);
  if ("error" in page) return NextResponse.json({ error: "validation failed", message: page.error }, { status: 422 });
  if (orgId && isAdminConfigured()) {
    // An authenticated org gets its own campaigns or an error, never sample data.
    try {
      const db = createAdminClient();
      const { data, error } = await db.from("campaigns").select("id,name,objective,status,budget_daily,currency").eq("org_id", orgId)
        .order("created_at", { ascending: false }).order("id", { ascending: true })
        // One extra row (range is inclusive) tells whether another page exists.
        .range(page.offset, page.offset + page.limit);
      if (error) throw error;
      const { items, paging } = toPage(data ?? [], page);
      return ok(items, false, { paging });
    } catch (e) {
      log("error", "api.v1.campaigns.failed", { reason: e instanceof Error ? e.message : "unknown" });
      return NextResponse.json(
        { error: "unavailable", message: "Campaigns could not be loaded. Please try again shortly." },
        { status: 503, headers: { "Retry-After": "30" } },
      );
    }
  }
  const { items, paging } = toPage(demoCampaigns.slice(page.offset, page.offset + page.limit + 1), page);
  return ok(items, demo, { paging });
}
