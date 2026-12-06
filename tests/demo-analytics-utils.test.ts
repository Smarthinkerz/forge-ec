import { test } from "node:test";
import assert from "node:assert/strict";
import { demoJourneys, demoForecastSeries, demoChannelPeriods } from "../lib/demo-analytics";
import { cn } from "../lib/utils/cn";

// The sample analytics shown to demo visitors must be stable between renders
// (seeded) and well formed, so charts never flicker or show impossible values.

test("demo journeys are deterministic and well formed", () => {
  const a = demoJourneys();
  assert.equal(a.length, 400);
  assert.deepEqual(demoJourneys(), a, "same seed, same journeys");
  assert.equal(demoJourneys(25).length, 25);
  assert.deepEqual(demoJourneys(0), []);
  const channels = new Set(["google", "meta", "tiktok", "pinterest"]);
  for (const j of a) {
    assert.ok(j.touchpoints.length >= 1 && j.touchpoints.length <= 3);
    for (const tp of j.touchpoints) {
      assert.ok(channels.has(tp.channel), tp.channel);
      assert.ok(Number.isInteger(tp.daysBeforeConversion) && tp.daysBeforeConversion >= 0 && tp.daysBeforeConversion <= 20);
    }
    const days = j.touchpoints.map((t) => t.daysBeforeConversion);
    assert.deepEqual(days, [...days].sort((x, y) => y - x), "oldest touch first");
    if (j.converted) assert.ok(j.revenue >= 50 && j.revenue <= 200);
    else assert.equal(j.revenue, 0);
  }
  const rate = a.filter((j) => j.converted).length / a.length;
  assert.ok(rate > 0.3 && rate < 0.6, `conversion rate ${rate}`);
});

test("demo forecast series covers consecutive days ending today", () => {
  const s = demoForecastSeries();
  assert.equal(s.length, 30);
  assert.equal(demoForecastSeries(7).length, 7);
  const today = new Date().toISOString().slice(0, 10);
  // Allow a run that straddles midnight.
  assert.ok([today, new Date(Date.now() - 864e5).toISOString().slice(0, 10)].includes(s[s.length - 1].date));
  for (let i = 1; i < s.length; i++) {
    const gap = (Date.parse(s[i].date) - Date.parse(s[i - 1].date)) / 864e5;
    assert.ok(gap >= 0.95 && gap <= 1.05, `gap ${gap} at ${s[i].date}`); // DST safe
  }
  for (const p of s) {
    assert.match(p.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(p.spend >= 500 && p.spend <= 900);
    assert.ok(p.revenue > p.spend, "positive return in the sample");
  }
  assert.deepEqual(demoForecastSeries().map((p) => [p.spend, p.revenue]), s.map((p) => [p.spend, p.revenue]));
});

test("demo channel periods are complete and non negative", () => {
  assert.deepEqual(demoChannelPeriods.map((c) => c.channel), ["google", "meta", "tiktok", "pinterest"]);
  for (const c of demoChannelPeriods) {
    for (const k of ["spend", "revenue", "conversions", "clicks", "prevRevenue", "prevSpend"] as const) {
      assert.ok(Number.isFinite(c[k]) && (c[k] as number) >= 0, `${c.channel}.${k}`);
    }
    assert.ok(c.conversions <= c.clicks, c.channel);
  }
});

test("cn joins conditional classes and lets later Tailwind classes win", () => {
  assert.equal(cn("a", false && "b", undefined, null, "c"), "a c");
  assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4");
  assert.equal(cn({ "text-neg": true, hidden: false }, ["mt-2", ["mt-4"]]), "text-neg mt-4");
  assert.equal(cn(), "");
});
