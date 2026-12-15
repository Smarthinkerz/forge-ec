// lib/dashboard/source.ts
// Data for the dashboard (growth overview). A signed in org sees its own
// metrics_daily rows: totals for the last 30 days, change against the 30 days
// before, the daily series and its top campaigns. With no org, or an org with
// no metrics yet, the page shows the labeled sample dataset. A database error
// for a real org returns a failed result so the page shows an error instead of
// sample numbers that look like the org's own.

import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAllPages } from "@/lib/supabase/paging";
import { demoSeries, demoTotals, demoCampaigns, type DayMetric } from "@/lib/demo";
import { resolveSource, type QueryDb, type Sourced } from "@/lib/analytics-engine/source";

export const WINDOW_DAYS = 30;

export type DashboardRow = {
  date: string; spend: number; revenue: number; impressions: number; conversions: number;
  campaign_id: string | null;
  campaigns: { name: string; status: string; channels: { platform: string } | null } | null;
};

export interface DashboardCampaign { name: string; channel: string; status: string; spend: number; revenue: number; roas: number; }
export interface DashboardTotals { spend: number; revenue: number; conversions: number; roas: number; }
/** Percent change against the previous window; null when there is no previous data to compare. */
export interface DashboardDeltas { roas: number | null; spend: number | null; revenue: number | null; conversions: number | null; }

export interface DashboardData {
  series: DayMetric[];
  totals: DashboardTotals;
  deltas: DashboardDeltas;
  campaigns: DashboardCampaign[];
  impressions: number;
  /** Channel with the most spend in the window, used for the carbon estimate. */
  mainChannel: string;
}

const DAY_MS = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** First day (inclusive) of the current and previous windows, as YYYY-MM-DD. */
export function windowStarts(today: Date): { current: string; previous: string } {
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return {
    current: iso(new Date(t - (WINDOW_DAYS - 1) * DAY_MS)),
    previous: iso(new Date(t - (2 * WINDOW_DAYS - 1) * DAY_MS)),
  };
}

/** Reads the org's metrics for the last two windows. Throws on a database error. */
export async function fetchDashboardRows(db: QueryDb, orgId: string, since: string): Promise<DashboardRow[]> {
  const rows = await fetchAllPages<DashboardRow>("metrics_daily", (from, to) => db
    .from("metrics_daily")
    .select("date, spend, revenue, impressions, conversions, campaign_id, campaigns(name, status, channels(platform))")
    .eq("org_id", orgId)
    .gte("date", since)
    .order("date", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to));
  return rows.reverse();
}

function change(cur: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

function totalsOf(days: DayMetric[]): DashboardTotals {
  const t = demoTotals(days);
  return { spend: round2(t.spend), revenue: round2(t.revenue), conversions: t.conversions, roas: t.roas };
}

function deltasOf(cur: DashboardTotals, prev: DashboardTotals): DashboardDeltas {
  return {
    roas: change(cur.roas, prev.roas), spend: change(cur.spend, prev.spend),
    revenue: change(cur.revenue, prev.revenue), conversions: change(cur.conversions, prev.conversions),
  };
}

/**
 * Builds the dashboard from the org's rows. Returns null when the org has no
 * metrics in either window, so the caller shows the labeled sample instead.
 */
export function buildDashboard(rows: DashboardRow[], today: Date): DashboardData | null {
  if (rows.length === 0) return null;
  const { current, previous } = windowStarts(today);
  const days = new Map<string, DayMetric>();
  const start = Date.parse(`${current}T00:00:00Z`);
  for (let i = 0; i < WINDOW_DAYS; i++) {
    const d = iso(new Date(start + i * DAY_MS));
    days.set(d, { date: d, spend: 0, revenue: 0, conversions: 0 });
  }
  const prev: DayMetric = { date: previous, spend: 0, revenue: 0, conversions: 0 };
  const camps = new Map<string, DashboardCampaign>();
  const channelSpend = new Map<string, number>();
  let impressions = 0;

  for (const r of rows) {
    const spend = Number(r.spend) || 0, revenue = Number(r.revenue) || 0, conversions = Number(r.conversions) || 0;
    const day = days.get(r.date);
    if (!day) {
      if (r.date >= previous && r.date < current) { prev.spend += spend; prev.revenue += revenue; prev.conversions += conversions; }
      continue;
    }
    day.spend += spend; day.revenue += revenue; day.conversions += conversions;
    impressions += Number(r.impressions) || 0;
    const channel = r.campaigns?.channels?.platform ?? "";
    if (channel) channelSpend.set(channel, (channelSpend.get(channel) ?? 0) + spend);
    if (r.campaign_id && r.campaigns) {
      const c = camps.get(r.campaign_id) ?? { name: r.campaigns.name, channel, status: r.campaigns.status, spend: 0, revenue: 0, roas: 0 };
      c.spend += spend; c.revenue += revenue;
      camps.set(r.campaign_id, c);
    }
  }

  const series = [...days.values()].map((d) => ({ ...d, spend: round2(d.spend), revenue: round2(d.revenue) }));
  const totals = totalsOf(series);
  const campaigns = [...camps.values()]
    .map((c) => ({ ...c, spend: round2(c.spend), revenue: round2(c.revenue), roas: c.spend ? round2(c.revenue / c.spend) : 0 }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const mainChannel = [...channelSpend.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  return { series, totals, deltas: deltasOf(totals, totalsOf([prev])), campaigns, impressions, mainChannel };
}

/** The labeled sample: deltas are computed from the sample's own previous 30 days. */
export function sampleDashboard(): DashboardData {
  const all = demoSeries(2 * WINDOW_DAYS);
  const series = all.slice(WINDOW_DAYS);
  const totals = totalsOf(series);
  return {
    series, totals, deltas: deltasOf(totals, totalsOf(all.slice(0, WINDOW_DAYS))),
    campaigns: demoCampaigns, impressions: 1_200_000, mainChannel: "meta",
  };
}

const EMPTY: DashboardData = {
  series: [], totals: { spend: 0, revenue: 0, conversions: 0, roas: 0 },
  deltas: { roas: null, spend: null, revenue: null, conversions: null }, campaigns: [], impressions: 0, mainChannel: "",
};

// Tests replace the request scoped client with an in memory fake.
let dbForTests: QueryDb | null = null;
export function setDashboardDbForTests(db?: QueryDb): void { dbForTests = db ?? null; }

/** Dashboard data for the signed in org, or the labeled sample. */
export async function getDashboard(today: Date = new Date()): Promise<Sourced<DashboardData>> {
  const org = isSupabaseConfigured() ? await getOrgContext() : null;
  const id = org?.orgId ?? null;
  return resolveSource(Boolean(id), async () => {
    const db = dbForTests ?? (await createClient());
    return buildDashboard(await fetchDashboardRows(db, id!, windowStarts(today).previous), today);
  }, sampleDashboard, EMPTY, "dashboard");
}
