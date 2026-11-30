// app/(app)/campaigns/actions.ts
"use server";
import { withAiBudget } from "@/lib/ai/budget";

import { draftCampaign } from "@/lib/campaigns/builder";
import { launchCampaign, type LaunchedCampaign } from "@/lib/campaigns/service";
import type { AdChannel, CampaignDraft } from "@/lib/channels/types";
import { authorize } from "@/lib/authz";
import { createClient } from "@/lib/supabase/server";
import { parseCampaignDraft, parseDraftInput } from "@/lib/validation/actions";

export async function draftCampaignAction(textIn: unknown, channelIn: unknown): Promise<CampaignDraft> {
  const parsed = parseDraftInput(textIn, channelIn);
  if (!parsed.ok) throw new Error(parsed.error);
  const { text, channel } = parsed;
  return withAiBudget(() => draftCampaign(text, channel as AdChannel));
}

export async function launchCampaignAction(input: CampaignDraft): Promise<LaunchedCampaign & { persisted: boolean }> {
  const parsed = parseCampaignDraft(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const draft = parsed.draft;
  const launched = await launchCampaign(draft);
  let persisted = false;

  // The launch itself is a sandbox simulation; saving it needs campaign.launch.
  const authz = await authorize("campaign.launch", { allowSignedOutDemo: true });
  if (authz.allowed && authz.mode === "member") {
    const org = authz.org;
    {
      try {
        const supabase = await createClient();
        const { data: ch } = await supabase
          .from("channels")
          .upsert({ org_id: org.orgId, platform: draft.channel, account_name: `${draft.channel} (sandbox)`, status: "connected" }, { onConflict: "id" })
          .select("id")
          .maybeSingle();
        const { data: camp } = await supabase
          .from("campaigns")
          .insert({
            org_id: org.orgId, channel_id: (ch as { id: string } | null)?.id ?? null,
            name: draft.name, objective: draft.objective, status: "active",
            budget_daily: draft.budgetDaily, currency: draft.currency,
          })
          .select("id")
          .single();
        if (camp) {
          await supabase.from("metrics_daily").insert({
            org_id: org.orgId, campaign_id: (camp as { id: string }).id, date: new Date().toISOString().slice(0, 10),
            spend: launched.result.spend, revenue: launched.result.revenue,
            impressions: launched.result.impressions, clicks: launched.result.clicks, conversions: launched.result.conversions,
          });
          persisted = true;
        }
      } catch { /* non-fatal */ }
    }
  }
  return { ...launched, persisted };
}
