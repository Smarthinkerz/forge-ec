// lib/campaigns/list.ts
// The campaigns screen lists the org's saved campaigns, so a launch is still
// there after a reload, and pause or resume is stored on the campaign row.
// Without a database (demo mode) or signed out, the list starts empty and
// launches stay on the screen only. A database error for a real org is
// reported as failed, never shown as an empty list.
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { QueryDb } from "@/lib/analytics-engine/source";
import type { AdChannel, CampaignDraft } from "@/lib/channels/types";
import type { CampaignResult } from "@/lib/channels/types";
import { log } from "@/lib/observability/logger";

export const LIST_LIMIT = 50;
const CHANNELS: AdChannel[] = ["google", "meta", "tiktok", "pinterest", "amazon"];
const OBJECTIVES: CampaignDraft["objective"][] = ["conversions", "traffic", "awareness", "catalog_sales"];

export type SavedCampaignRow = {
  id: string; name: string; objective: string; status: string;
  budget_daily: number | string; currency: string; created_at: string;
  channels: { platform: string } | null;
  metrics_daily: { spend: number | string; revenue: number | string; impressions: number | string; clicks: number | string; conversions: number | string }[] | null;
};

/** A campaign as the campaigns screen shows it. */
export interface CampaignView {
  /** Database id when saved, otherwise the sandbox external id. */
  externalId: string;
  dbId?: string;
  draft: CampaignDraft;
  result: CampaignResult;
  persisted: boolean;
  paused: boolean;
  /** Ended or draft campaigns cannot be paused or resumed from the list. */
  status: "active" | "paused" | "draft" | "ended";
}

export interface SavedCampaigns { campaigns: CampaignView[]; failed: boolean; }

/** Reads the org's newest campaigns with their metrics. Throws on a database error. */
export async function fetchSavedCampaigns(db: QueryDb, orgId: string): Promise<SavedCampaignRow[]> {
  const { data, error } = await db
    .from("campaigns")
    .select("id, name, objective, status, budget_daily, currency, created_at, channels(platform), metrics_daily(spend, revenue, impressions, clicks, conversions)")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`campaigns: ${error.message ?? "query failed"}`);
  return (data as SavedCampaignRow[] | null) ?? [];
}

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Totals the campaign's recorded metrics. A campaign with no metrics shows zeros. */
export function toCampaignView(row: SavedCampaignRow): CampaignView {
  type Totals = { impressions: number; clicks: number; spend: number; conversions: number; revenue: number };
  const m = (row.metrics_daily ?? []).reduce<Totals>(
    (a, r) => ({
      impressions: a.impressions + num(r.impressions), clicks: a.clicks + num(r.clicks),
      spend: a.spend + num(r.spend), conversions: a.conversions + num(r.conversions), revenue: a.revenue + num(r.revenue),
    }),
    { impressions: 0, clicks: 0, spend: 0, conversions: 0, revenue: 0 },
  );
  const platform = row.channels?.platform as AdChannel | undefined;
  const status = (["active", "paused", "draft", "ended"] as const).find((s) => s === row.status) ?? "draft";
  return {
    externalId: row.id,
    dbId: row.id,
    draft: {
      name: row.name,
      channel: platform && CHANNELS.includes(platform) ? platform : "meta",
      objective: OBJECTIVES.find((o) => o === row.objective) ?? "conversions",
      budgetDaily: num(row.budget_daily),
      currency: row.currency || "USD",
      audience: "",
    },
    result: {
      impressions: m.impressions, clicks: m.clicks, spend: round2(m.spend), conversions: m.conversions,
      revenue: round2(m.revenue), roas: m.spend ? round2(m.revenue / m.spend) : 0,
    },
    persisted: true,
    paused: status === "paused",
    status,
  };
}

// Tests replace the request scoped client with an in memory fake.
let dbForTests: QueryDb | null = null;
export function setCampaignsDbForTests(db?: QueryDb): void { dbForTests = db ?? null; }
export async function campaignsDb(): Promise<QueryDb> { return dbForTests ?? createClient(); }

/** The signed in org's saved campaigns; empty in demo mode or signed out. */
export async function getSavedCampaigns(): Promise<SavedCampaigns> {
  if (!isSupabaseConfigured()) return { campaigns: [], failed: false };
  const org = await getOrgContext();
  if (!org) return { campaigns: [], failed: false };
  try {
    const rows = await fetchSavedCampaigns(await campaignsDb(), org.orgId);
    return { campaigns: rows.map(toCampaignView), failed: false };
  } catch (err) {
    log("error", "campaigns.load_failed", { error: err instanceof Error ? err.message : String(err) });
    return { campaigns: [], failed: true };
  }
}

/**
 * Pauses or resumes a campaign, scoped to the org. Draft and ended campaigns
 * are left alone. Returns true only when a row was updated.
 */
export async function setCampaignPaused(db: QueryDb, orgId: string, id: string, paused: boolean): Promise<boolean> {
  const { data, error } = await db
    .from("campaigns")
    .update({ status: paused ? "paused" : "active" })
    .eq("id", id)
    .eq("org_id", orgId)
    .in("status", ["active", "paused"])
    .select("id");
  if (error) throw new Error(`campaigns: ${error.message ?? "update failed"}`);
  return Array.isArray(data) && data.length > 0;
}
