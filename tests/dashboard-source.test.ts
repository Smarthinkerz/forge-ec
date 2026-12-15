import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildDashboard, fetchDashboardRows, sampleDashboard, windowStarts, WINDOW_DAYS, type DashboardRow,
} from "../lib/dashboard/source";
import { resolveSource } from "../lib/analytics-engine/source";
import { t } from "../lib/i18n";

// In memory stand in for the supabase-js query builder. No network.
function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const calls: string[] = [];
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "gte", "order", "range"]) {
    chain[m] = (...args: unknown[]) => { calls.push(`${m}:${JSON.stringify(args)}`); return chain; };
  }
  chain.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return { db: { from: (table: string) => { calls.push(`from:${table}`); return chain; } }, calls };
}

const ORG = "11111111-1111-4111-8111-111111111111";
const TODAY = new Date("2026-12-03T10:00:00Z");
const row = (date: string, id: string | null, spend: number, revenue: number, conversions = 1, platform = "google"): DashboardRow => ({
  date, spend, revenue, impressions: 1000, conversions, campaign_id: id,
  campaigns: id ? { name: `Campaign ${id}`, status: "active", channels: { platform } } : null,
});
const quiet = () => { const orig = console.error; console.error = () => {}; return () => { console.error = orig; }; };

test("windows cover the last 30 days and the 30 before", () => {
  assert.deepEqual(windowStarts(TODAY), { current: "2026-11-04", previous: "2026-10-05" });
});

test("fetchDashboardRows scopes to the org and window and throws on a database error", async () => {
  const ok = fakeDb({ data: [row("2026-12-01", "a", 1, 2)], error: null });
  assert.equal((await fetchDashboardRows(ok.db, ORG, "2026-10-05")).length, 1);
  assert.ok(ok.calls.includes("from:metrics_daily"));
  assert.ok(ok.calls.includes(`eq:${JSON.stringify(["org_id", ORG])}`));
  assert.ok(ok.calls.includes(`gte:${JSON.stringify(["date", "2026-10-05"])}`));
  await assert.rejects(fetchDashboardRows(fakeDb({ data: null, error: { message: "boom" } }).db, ORG, "x"), /metrics_daily/);
  assert.deepEqual(await fetchDashboardRows(fakeDb({ data: null, error: null }).db, ORG, "x"), []);
});

test("an org with no metrics gets null so the page shows the labeled sample", () => {
  assert.equal(buildDashboard([], TODAY), null);
});

test("totals, deltas, series and top campaigns come from the org's rows", () => {
  const rows = [
    row("2026-10-10", "a", 100, 200, 2), // previous window
    row("2026-11-04", "a", 50, 300, 3),  // first day of current window
    row("2026-12-03", "b", 150, 300, 1, "meta"),
    row("2026-12-03", null, 0, 0, 0),
  ];
  const d = buildDashboard(rows, TODAY)!;
  assert.equal(d.series.length, WINDOW_DAYS);
  assert.equal(d.series[0].date, "2026-11-04");
  assert.equal(d.series.at(-1)!.date, "2026-12-03");
  assert.deepEqual(d.totals, { spend: 200, revenue: 600, conversions: 4, roas: 3 });
  assert.equal(d.deltas.spend, 100);
  assert.equal(d.deltas.revenue, 200);
  assert.equal(d.deltas.conversions, 100);
  assert.equal(d.deltas.roas, 50);
  assert.deepEqual(d.campaigns.map((c) => [c.name, c.channel, c.roas]), [["Campaign a", "google", 6], ["Campaign b", "meta", 2]]);
  assert.equal(d.mainChannel, "meta");
  assert.equal(d.impressions, 3000);
});

test("no previous window data means no change figure, not an invented one", () => {
  const d = buildDashboard([row("2026-12-01", "a", 10, 40)], TODAY)!;
  assert.deepEqual(d.deltas, { roas: null, spend: null, revenue: null, conversions: null });
});

test("the sample computes its deltas from its own data", () => {
  const s = sampleDashboard();
  assert.equal(s.series.length, WINDOW_DAYS);
  for (const v of Object.values(s.deltas)) assert.equal(typeof v, "number");
  assert.notEqual(s.deltas.roas, 12.4);
});

test("a database error for a real org is failed, never sample", async () => {
  const restore = quiet();
  try {
    const r = await resolveSource(true, async () => { throw new Error("down"); }, sampleDashboard, null, "dashboard");
    assert.equal(r.failed, true);
    assert.equal(r.isReal, false);
    assert.equal(r.data, null);
  } finally { restore(); }
});

test("dashboard page uses the source, labels the sample and has no hardcoded deltas", () => {
  const src = readFileSync(new URL("../app/(app)/dashboard/page.tsx", import.meta.url), "utf8");
  assert.match(src, /getDashboard\(\)/);
  assert.match(src, /dash\.loadFailed/);
  assert.match(src, /dash\.sampleData/);
  assert.doesNotMatch(src, /delta=\{-?\d/);
  assert.doesNotMatch(src, /vs prev\. 30d/);
  assert.doesNotMatch(src, /demoCampaigns|demoSeries/);
});

test("new dashboard copy exists in every locale without dashes", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    for (const k of ["dash.vsPrev", "dash.sampleData", "dash.subtitleSample", "dash.loadFailed", "dash.noCampaigns", "status.draft", "status.ended"]) {
      const v = t(locale, k);
      assert.notEqual(v, k, `${locale} ${k}`);
      assert.doesNotMatch(v, /[–—]/);
    }
  }
});
