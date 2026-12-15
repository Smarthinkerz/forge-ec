// lib/analytics-engine/source.ts
// Real-data source for the analytics page and the agents. When Supabase is
// connected AND the org has enough data, these return live results computed
// from the database. With no org, or too little data, they return the labeled
// sample dataset. When the database query fails for a real org they return an
// empty result marked failed, so a real org is never shown sample numbers as
// if the outage were its data.

import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { demoJourneys, demoForecastSeries, demoChannelPeriods } from "@/lib/demo-analytics";
import { fetchAllPages } from "@/lib/supabase/paging";
import { log } from "@/lib/observability/logger";
import type { DayPoint } from "@/lib/analytics-engine/forecast";
import type { ChannelPeriod } from "@/lib/analytics-engine/insights";
import type { Journey } from "@/lib/analytics-engine/attribution";

export interface Sourced<T> { data: T; isReal: boolean; failed?: true; }

export type MetricRow = {
  date: string; spend: number; revenue: number; clicks: number; conversions: number;
  campaigns: { channels: { platform: string } | null } | null;
};
export type TouchRow = { conversion_id: string; channel: string; days_before: number; revenue: number; converted: boolean };

// Minimal shape of the supabase-js query builder used here (lets tests pass an
// in memory fake).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type QueryDb = { from: (table: string) => any };

/**
 * Reads the org's daily metrics, oldest first. Pages are read newest first, so
 * if an org ever exceeds the row cap it is the oldest history that is left
 * out, not the current period. Throws on a database error.
 */
export async function fetchMetrics(db: QueryDb, orgId: string): Promise<MetricRow[]> {
  const rows = await fetchAllPages<MetricRow>("metrics_daily", (from, to) => db
    .from("metrics_daily")
    .select("date, spend, revenue, clicks, conversions, campaigns(channels(platform))")
    .eq("org_id", orgId)
    .order("date", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to));
  return rows.reverse();
}

/** Reads the org's newest attribution touchpoints. Throws on a database error. */
export async function fetchTouchpoints(db: QueryDb, orgId: string): Promise<TouchRow[]> {
  return fetchAllPages<TouchRow>("touchpoints", (from, to) => db
    .from("touchpoints")
    .select("conversion_id, channel, days_before, revenue, converted")
    .eq("org_id", orgId)
    .order("id", { ascending: false })
    .range(from, to));
}

/** Daily spend and revenue; null when there is too little history. */
export function forecastFromRows(rows: MetricRow[]): DayPoint[] | null {
  if (rows.length < 5) return null;
  const byDate = new Map<string, DayPoint>();
  for (const r of rows) {
    const d = byDate.get(r.date) ?? { date: r.date, spend: 0, revenue: 0 };
    d.spend += Number(r.spend) || 0; d.revenue += Number(r.revenue) || 0;
    byDate.set(r.date, d);
  }
  return [...byDate.values()];
}

/** Per channel current vs previous period; null when there is too little data. */
export function periodsFromRows(rows: MetricRow[]): ChannelPeriod[] | null {
  if (rows.length < 5) return null;
  const dates = rows.map((r) => r.date).sort();
  const cutoff = dates[Math.floor(dates.length / 2)]; // split history in half
  const days = Math.round((Date.parse(dates[dates.length - 1]) - Date.parse(cutoff)) / 86_400_000) + 1;
  const acc = new Map<string, ChannelPeriod>();
  for (const r of rows) {
    const ch = r.campaigns?.channels?.platform ?? "unknown";
    const c = acc.get(ch) ?? { channel: ch, spend: 0, revenue: 0, conversions: 0, clicks: 0, prevRevenue: 0, prevSpend: 0, days };
    const recent = r.date >= cutoff;
    if (recent) { c.spend += +r.spend || 0; c.revenue += +r.revenue || 0; c.conversions += +r.conversions || 0; c.clicks += +r.clicks || 0; }
    else { c.prevSpend += +r.spend || 0; c.prevRevenue += +r.revenue || 0; }
    acc.set(ch, c);
  }
  const periods = [...acc.values()].filter((c) => c.spend > 0);
  return periods.length ? periods : null;
}

/** Touchpoints grouped by conversion; null when there are too few. */
export function journeysFromRows(rows: TouchRow[]): Journey[] | null {
  if (rows.length < 10) return null;
  const byConv = new Map<string, Journey>();
  for (const r of rows) {
    const j = byConv.get(r.conversion_id) ?? { touchpoints: [], converted: r.converted, revenue: Number(r.revenue) || 0 };
    j.touchpoints.push({ channel: r.channel, daysBeforeConversion: r.days_before });
    j.converted = j.converted || r.converted;
    byConv.set(r.conversion_id, j);
  }
  return [...byConv.values()].map((j) => ({
    ...j, touchpoints: j.touchpoints.sort((a, b) => b.daysBeforeConversion - a.daysBeforeConversion),
  }));
}

/**
 * Resolves one analytics source. No org: sample. Org with too little data
 * (load returns null): sample. Database error for an org: empty and failed.
 */
export async function resolveSource<T>(
  hasOrg: boolean, load: () => Promise<T | null>, sample: () => T, empty: T, name: string,
): Promise<Sourced<T>> {
  if (!hasOrg) return { data: sample(), isReal: false };
  try {
    const real = await load();
    return real === null ? { data: sample(), isReal: false } : { data: real, isReal: true };
  } catch (err) {
    log("error", "analytics.load_failed", { source: name, error: err instanceof Error ? err.message : String(err) });
    return { data: empty, isReal: false, failed: true };
  }
}

// Tests replace the request scoped client with an in memory fake.
let dbForTests: QueryDb | null = null;
export function setAnalyticsDbForTests(db?: QueryDb): void { dbForTests = db ?? null; }
async function client(): Promise<QueryDb> { return dbForTests ?? createClient(); }

async function orgId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const org = await getOrgContext();
  return org?.orgId ?? null;
}

/** Daily spend/revenue series for the ROAS forecast. */
export async function getForecastSeries(): Promise<Sourced<DayPoint[]>> {
  const id = await orgId();
  return resolveSource(Boolean(id),
    async () => forecastFromRows(await fetchMetrics(await client(), id!)),
    () => demoForecastSeries(30), [], "forecast");
}

/** Per-channel current-vs-previous period metrics for insights and agents. */
export async function getChannelPeriods(): Promise<Sourced<ChannelPeriod[]>> {
  const id = await orgId();
  return resolveSource(Boolean(id),
    async () => periodsFromRows(await fetchMetrics(await client(), id!)),
    () => demoChannelPeriods, [], "channel_periods");
}

/** Customer journeys (touchpoints grouped by conversion) for attribution. */
export async function getJourneys(): Promise<Sourced<Journey[]>> {
  const id = await orgId();
  return resolveSource(Boolean(id),
    async () => journeysFromRows(await fetchTouchpoints(await client(), id!)),
    () => demoJourneys(400), [], "journeys");
}
