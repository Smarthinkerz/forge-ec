// app/(app)/campaigns/actions.ts
"use server";
import { withAiBudget } from "@/lib/ai/budget";

import { draftCampaign, type DraftResult } from "@/lib/campaigns/builder";
import { launchCampaign, type LaunchedCampaign } from "@/lib/campaigns/service";
import type { AdChannel, CampaignDraft } from "@/lib/channels/types";
import { authorize, DENY_ROLE } from "@/lib/authz";
import { createClient } from "@/lib/supabase/server";
import { persistLaunchedCampaignId } from "@/lib/campaigns/persist";
import { campaignsDb, setCampaignPaused } from "@/lib/campaigns/list";
import { isStoreId as isUuid } from "@/lib/validation/actions";
import { parseCampaignDraft, parseDraftInput } from "@/lib/validation/actions";
import { requestLocale } from "@/lib/i18n/server";

export async function draftCampaignAction(textIn: unknown, channelIn: unknown): Promise<DraftResult> {
  const parsed = parseDraftInput(textIn, channelIn);
  if (!parsed.ok) throw new Error(parsed.error);
  const { text, channel } = parsed;
  const language = await requestLocale();
  return withAiBudget(() => draftCampaign(text, channel as AdChannel, "USD", language));
}

export async function launchCampaignAction(input: CampaignDraft): Promise<LaunchedCampaign & { persisted: boolean; dbId?: string }> {
  const parsed = parseCampaignDraft(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const draft = parsed.draft;
  const launched = await launchCampaign(draft);
  let dbId: string | null = null;

  // The launch itself is a sandbox simulation; saving it needs campaign.launch.
  const authz = await authorize("campaign.launch", { allowSignedOutDemo: true });
  if (authz.allowed && authz.mode === "member") {
    try {
      dbId = await persistLaunchedCampaignId(await createClient(), authz.org.orgId, launched);
    } catch {
      dbId = null;
    }
  }
  return dbId ? { ...launched, persisted: true, dbId } : { ...launched, persisted: false };
}

export type PauseResult =
  | { ok: true; persisted: boolean }
  | { ok: false; code: "invalid" | "signed_out" | "role" | "not_found" | "db" };

/**
 * Pauses or resumes a saved campaign. Campaigns are sandbox launches, so this
 * stores the status on the campaign row; it does not call an ad platform.
 * In demo mode nothing is stored and the screen keeps the change locally.
 */
export async function setCampaignPausedAction(idIn: unknown, pausedIn: unknown): Promise<PauseResult> {
  if (!isUuid(idIn) || typeof pausedIn !== "boolean") return { ok: false, code: "invalid" };
  const authz = await authorize("campaign.edit");
  if (!authz.allowed) return { ok: false, code: authz.reason === DENY_ROLE ? "role" : "signed_out" };
  if (authz.mode === "demo") return { ok: true, persisted: false };
  try {
    const updated = await setCampaignPaused(await campaignsDb(), authz.org.orgId, idIn, pausedIn);
    return updated ? { ok: true, persisted: true } : { ok: false, code: "not_found" };
  } catch {
    return { ok: false, code: "db" };
  }
}
