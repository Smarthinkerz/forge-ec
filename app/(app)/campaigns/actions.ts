// app/(app)/campaigns/actions.ts
"use server";
import { withAiBudget } from "@/lib/ai/budget";

import { draftCampaign } from "@/lib/campaigns/builder";
import { launchCampaign, type LaunchedCampaign } from "@/lib/campaigns/service";
import type { AdChannel, CampaignDraft } from "@/lib/channels/types";
import { authorize } from "@/lib/authz";
import { createClient } from "@/lib/supabase/server";
import { persistLaunchedCampaign } from "@/lib/campaigns/persist";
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
    try {
      persisted = await persistLaunchedCampaign(await createClient(), authz.org.orgId, launched);
    } catch {
      persisted = false;
    }
  }
  return { ...launched, persisted };
}
