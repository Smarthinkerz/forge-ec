// Save a launched campaign for an org. supabase-js returns errors instead of
// throwing, so every step reads { error } and the result is only reported as
// saved when the campaign and its first metrics row were both written.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LaunchedCampaign } from "@/lib/campaigns/service";

type Db = Pick<SupabaseClient, "from">;

/** Reuse the org's channel row for this platform, or create one. */
async function channelIdFor(db: Db, orgId: string, platform: string): Promise<string | null> {
  const found = await db
    .from("channels")
    .select("id")
    .eq("org_id", orgId)
    .eq("platform", platform)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (found.error) return null;
  if (found.data) return (found.data as { id: string }).id;
  const created = await db
    .from("channels")
    .insert({ org_id: orgId, platform, account_name: `${platform} (sandbox)`, status: "connected" })
    .select("id")
    .single();
  if (created.error || !created.data) return null;
  return (created.data as { id: string }).id;
}

export async function persistLaunchedCampaign(db: Db, orgId: string, launched: LaunchedCampaign): Promise<boolean> {
  return (await persistLaunchedCampaignId(db, orgId, launched)) !== null;
}

/** Same as persistLaunchedCampaign, returning the saved campaign id (null when not saved). */
export async function persistLaunchedCampaignId(db: Db, orgId: string, launched: LaunchedCampaign): Promise<string | null> {
  const { draft, result } = launched;
  try {
    const channelId = await channelIdFor(db, orgId, draft.channel);
    if (!channelId) return null;
    const camp = await db
      .from("campaigns")
      .insert({
        org_id: orgId, channel_id: channelId,
        name: draft.name, objective: draft.objective, status: "active",
        budget_daily: draft.budgetDaily, currency: draft.currency,
      })
      .select("id")
      .single();
    if (camp.error || !camp.data) return null;
    const campaignId = (camp.data as { id: string }).id;
    const metrics = await db.from("metrics_daily").insert({
      org_id: orgId, campaign_id: campaignId, date: new Date().toISOString().slice(0, 10),
      spend: result.spend, revenue: result.revenue,
      impressions: result.impressions, clicks: result.clicks, conversions: result.conversions,
    });
    if (metrics.error) {
      // Do not leave a half saved campaign behind; a retry would duplicate it.
      await db.from("campaigns").delete().eq("id", campaignId).eq("org_id", orgId);
      return null;
    }
    return campaignId;
  } catch {
    return null;
  }
}
