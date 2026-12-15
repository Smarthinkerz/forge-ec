import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchAllPages, MAX_ROWS, PAGE_SIZE } from "../lib/supabase/paging";
import { fetchMetrics, fetchTouchpoints, forecastFromRows } from "../lib/analytics-engine/source";
import { buildDashboard, fetchDashboardRows, windowStarts } from "../lib/dashboard/source";

// In memory table that behaves like Supabase: filters, sorts, and never
// returns more than 1000 rows per request, without an error. No network.
type Row = Record<string, unknown> & { id: number };
function table(rows: Row[], failAfterPages = Infinity) {
  let requests = 0;
  const from = () => {
    let out = [...rows];
    const sorts: { col: string; asc: boolean }[] = [];
    let range: [number, number] = [0, PAGE_SIZE - 1];
    const q: Record<string, unknown> = {
      select: () => q,
      eq: (c: string, v: unknown) => { out = out.filter((r) => r[c] === v); return q; },
      gte: (c: string, v: string) => { out = out.filter((r) => String(r[c]) >= v); return q; },
      order: (col: string, o: { ascending: boolean }) => { sorts.push({ col, asc: o.ascending }); return q; },
      limit: (n: number) => { range = [0, n - 1]; return q; },
      range: (a: number, b: number) => { range = [a, b]; return q; },
      then: (resolve: (v: unknown) => unknown) => {
        requests++;
        if (requests > failAfterPages) return resolve({ data: null, error: { message: "timeout" } });
        out.sort((x, y) => {
          for (const s of sorts) {
            const a = x[s.col] as string | number, b = y[s.col] as string | number;
            if (a !== b) return (a < b ? -1 : 1) * (s.asc ? 1 : -1);
          }
          return 0;
        });
        return resolve({ data: out.slice(range[0], Math.min(range[1] + 1, range[0] + PAGE_SIZE)), error: null });
      },
    };
    return q;
  };
  return { db: { from }, requests: () => requests };
}

const ORG = "11111111-1111-4111-8111-111111111111";
const DAY = 86_400_000;
const TODAY = new Date("2026-12-15T08:00:00Z");
const dayBack = (n: number) => new Date(TODAY.getTime() - n * DAY).toISOString().slice(0, 10);

/** 40 campaigns with one row a day for 60 days: 2400 rows, spend 1 and revenue 3 each. */
const busyOrg: Row[] = Array.from({ length: 60 * 40 }, (_, i) => {
  const day = 59 - Math.floor(i / 40), camp = `c${i % 40}`;
  return {
    id: i + 1, org_id: ORG, date: dayBack(day), spend: 1, revenue: 3, impressions: 10, clicks: 2, conversions: 1,
    campaign_id: camp, campaigns: { name: camp, status: "active", channels: { platform: "meta" } },
  };
});

test("the dashboard totals every row of a busy org, up to today", async () => {
  const t = table(busyOrg);
  const rows = await fetchDashboardRows(t.db, ORG, windowStarts(TODAY).previous);
  assert.equal(rows.length, 2400);
  assert.equal(new Set(rows.map((r) => (r as unknown as Row).id)).size, 2400);
  const d = buildDashboard(rows, TODAY)!;
  assert.equal(d.totals.spend, 30 * 40);
  assert.equal(d.totals.revenue, 30 * 40 * 3);
  assert.equal(d.series.at(-1)!.date, dayBack(0));
  assert.equal(d.series.at(-1)!.spend, 40);
  assert.equal(d.deltas.spend, 0);
  assert.equal(t.requests(), 3);
});

test("analytics metrics include the newest day and stay oldest first", async () => {
  const rows = await fetchMetrics(table(busyOrg).db, ORG);
  assert.equal(rows.length, 2400);
  assert.equal(rows[0].date, dayBack(59));
  assert.equal(rows.at(-1)!.date, dayBack(0));
  const series = forecastFromRows(rows)!;
  assert.equal(series.length, 60);
  assert.equal(series.at(-1)!.spend, 40);
});

test("touchpoints are read past the first 1000", async () => {
  const touches: Row[] = Array.from({ length: 1500 }, (_, i) => ({
    id: i + 1, org_id: ORG, conversion_id: `c${i}`, channel: "meta", days_before: 0, revenue: 1, converted: true,
  }));
  assert.equal((await fetchTouchpoints(table(touches).db, ORG)).length, 1500);
});

test("rows of another org are never read", async () => {
  const other = busyOrg.map((r) => ({ ...r, org_id: "other" }));
  assert.equal((await fetchMetrics(table([...busyOrg, ...other]).db, ORG)).length, 2400);
});

test("an error on a later page fails the read instead of returning part of the data", async () => {
  await assert.rejects(fetchMetrics(table(busyOrg, 1).db, ORG), /metrics_daily: timeout/);
});

test("reads stop at the row cap", async () => {
  let pages = 0;
  const full = Array.from({ length: PAGE_SIZE }, (_, i) => i);
  const rows = await fetchAllPages<number>("x", async () => { pages++; return { data: full, error: null }; });
  assert.equal(rows.length, MAX_ROWS);
  assert.equal(pages, MAX_ROWS / PAGE_SIZE);
});
