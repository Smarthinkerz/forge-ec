import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  fetchMetrics, fetchTouchpoints, forecastFromRows, periodsFromRows, journeysFromRows, resolveSource,
  type MetricRow, type TouchRow,
} from "../lib/analytics-engine/source";
import { dataState } from "../components/analytics/AnalyticsClient";
import { t } from "../lib/i18n";

// In memory stand in for the supabase-js query builder. No network.
function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const calls: string[] = [];
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "range"]) {
    chain[m] = (...args: unknown[]) => { calls.push(`${m}:${JSON.stringify(args)}`); return chain; };
  }
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { db: { from: (table: string) => { calls.push(`from:${table}`); return chain; } }, calls };
}

const ORG = "11111111-1111-4111-8111-111111111111";
const metric = (date: string, platform: string, spend: number, revenue: number): MetricRow => ({
  date, spend, revenue, clicks: 10, conversions: 2, campaigns: { channels: { platform } },
});
const quiet = () => { const orig = console.error; console.error = () => {}; return () => { console.error = orig; }; };

test("fetchMetrics scopes to the org and throws on a database error", async () => {
  const ok = fakeDb({ data: [metric("2026-11-01", "meta", 1, 2)], error: null });
  assert.equal((await fetchMetrics(ok.db, ORG)).length, 1);
  assert.ok(ok.calls.includes(`eq:${JSON.stringify(["org_id", ORG])}`));
  await assert.rejects(fetchMetrics(fakeDb({ data: null, error: { message: "boom" } }).db, ORG), /metrics_daily/);
});

test("fetchTouchpoints reads the error instead of ignoring it", async () => {
  await assert.rejects(fetchTouchpoints(fakeDb({ data: null, error: { message: "boom" } }).db, ORG), /touchpoints/);
  const ok = fakeDb({ data: null, error: null });
  assert.deepEqual(await fetchTouchpoints(ok.db, ORG), []);
});

test("row helpers return null when there is too little data", () => {
  assert.equal(forecastFromRows([metric("2026-11-01", "meta", 1, 2)]), null);
  assert.equal(periodsFromRows([]), null);
  assert.equal(journeysFromRows([]), null);
  const rows = ["01", "02", "03", "04", "05", "06"].map((d) => metric(`2026-11-${d}`, "meta", 10, 30));
  assert.equal(forecastFromRows(rows)?.length, 6);
  const periods = periodsFromRows(rows)!;
  assert.equal(periods[0].channel, "meta");
  assert.equal(periods[0].spend + periods[0].prevSpend, 60);
  const touches: TouchRow[] = Array.from({ length: 10 }, (_, i) => ({
    conversion_id: `c${i % 2}`, channel: i % 3 ? "meta" : "google", days_before: i, revenue: 50, converted: true,
  }));
  assert.equal(journeysFromRows(touches)?.length, 2);
});

test("no org or too little data gives the labeled sample", async () => {
  assert.deepEqual(await resolveSource(false, async () => [1], () => [9], [], "x"), { data: [9], isReal: false });
  assert.deepEqual(await resolveSource(true, async () => null, () => [9], [], "x"), { data: [9], isReal: false });
  assert.deepEqual(await resolveSource(true, async () => [1], () => [9], [], "x"), { data: [1], isReal: true });
});

test("a database error for a real org is failed and empty, never sample data", async () => {
  const restore = quiet();
  try {
    const r = await resolveSource(true, async () => { throw new Error("db down"); }, () => [9], [] as number[], "x");
    assert.deepEqual(r, { data: [], isReal: false, failed: true });
  } finally { restore(); }
});

test("header state is live, mixed or sample from the panel sources", () => {
  assert.equal(dataState({ forecast: true, attribution: true, insights: true }), "live");
  assert.equal(dataState({ forecast: true, attribution: false, insights: true }), "mixed");
  assert.equal(dataState({ forecast: false, attribution: false, insights: false }), "sample");
});

test("analytics page shows an error on failure and labels each panel", () => {
  const page = readFileSync(new URL("../app/(app)/analytics/page.tsx", import.meta.url), "utf8");
  assert.match(page, /failed \|\| periodsS\.failed \|\| journeysS\.failed\) return <AnalyticsLoadError \/>/);
  assert.doesNotMatch(page, /seriesS\.isReal \|\| periodsS\.isReal/);
  const client = readFileSync(new URL("../components/analytics/AnalyticsClient.tsx", import.meta.url), "utf8");
  for (const p of ["real.forecast", "real.attribution", "real.insights"]) assert.ok(client.includes(`sampleTag(${p})`), p);
  assert.match(client, /analytics\.ltvAssumed/);
});

test("agents fail the run instead of recommending when campaign data cannot be read", () => {
  const snaps = readFileSync(new URL("../lib/agents/snapshots.ts", import.meta.url), "utf8");
  assert.match(snaps, /if \(failed\) return \{ snapshots: \[\], isReal: false, failed \}/);
  const action = readFileSync(new URL("../app/(app)/agents/actions.ts", import.meta.url), "utf8");
  assert.match(action, /if \(failed\) throw new Error/);
});

test("new analytics strings exist in en, ar and ja", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const k of ["analytics.loadFailed", "analytics.partlySample", "analytics.subtitleMixed", "analytics.ltvAssumed"]) {
      assert.notEqual(t(locale, k), k, `${locale} ${k}`);
    }
  }
});
