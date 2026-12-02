import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadBillingState } from "../lib/billing/usage";
import { t } from "../lib/i18n";

// In memory stand in for the supabase-js query builder. No network.
type Fail = Partial<Record<string, boolean>>;
const ORG = "11111111-1111-4111-8111-111111111111";

function fakeDb(opts: { plan?: unknown; counts?: Record<string, number>; fail?: Fail } = {}) {
  const calls: { table: string; filters: [string, unknown][] }[] = [];
  const from = (table: string) => {
    const filters: [string, unknown][] = [];
    calls.push({ table, filters });
    const run = () => {
      if (opts.fail?.[table]) return { data: null, count: null, error: { message: "db error" } };
      if (table === "organizations") return { data: opts.plan === undefined ? null : { plan: opts.plan }, error: null };
      const key = table === "audit_log" ? `audit_log:${filters.find(([k]) => k === "action")?.[1]}` : table;
      return { data: null, count: opts.counts?.[key] ?? 0, error: null };
    };
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
      maybeSingle: async () => run(),
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(run()).then(res, rej),
    };
    return q;
  };
  return { db: { from } as never, calls };
}

test("reads the org's real plan from organizations", async () => {
  const { db } = fakeDb({ plan: "growth" });
  const s = await loadBillingState(db, ORG);
  assert.equal(s.plan, "growth");
  assert.equal(s.isReal, true);
  assert.equal(s.unavailable, undefined);
});

test("unknown or missing plan values fall back to free", async () => {
  assert.equal((await loadBillingState(fakeDb({ plan: "platinum" }).db, ORG)).plan, "free");
  assert.equal((await loadBillingState(fakeDb().db, ORG)).plan, "free");
});

test("counts are scoped to the org and ai credits to track events", async () => {
  const { db, calls } = fakeDb({ plan: "starter", counts: { stores: 2, channels: 3, campaigns: 5, memberships: 4, "audit_log:track": 9 } });
  const s = await loadBillingState(db, ORG);
  assert.deepEqual(s.usage, { stores: 2, channels: 3, campaigns: 5, aiCredits: 9, seats: 4 });
  for (const c of calls.filter((c) => c.table !== "organizations")) {
    assert.ok(c.filters.some(([k, v]) => k === "org_id" && v === ORG), c.table);
  }
});

test("any database error throws instead of reporting zero usage", async () => {
  for (const table of ["organizations", "stores", "channels", "campaigns", "audit_log", "memberships"]) {
    await assert.rejects(loadBillingState(fakeDb({ plan: "growth", fail: { [table]: true } }).db, ORG), table);
  }
});

test("getBillingState never shows sample data or another plan to a real org on failure", () => {
  const src = readFileSync(new URL("../lib/billing/usage.ts", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("export async function getBillingState"));
  assert.match(body, /catch \{\s*return \{ plan: "free", usage: NO_USAGE, isReal: true, unavailable: true \};/);
  assert.doesNotMatch(src, /\(org as \{ plan\?: PlanId \}\)/);
});

test("the settings page shows an alert when billing state is unavailable", () => {
  const page = readFileSync(new URL("../app/(app)/settings/page.tsx", import.meta.url), "utf8");
  assert.match(page, /unavailable \? <BillingUnavailable \/> : <BillingClient/);
  const comp = readFileSync(new URL("../components/settings/BillingUnavailable.tsx", import.meta.url), "utf8");
  assert.match(comp, /role="alert"[^>]*>\{t\("billing\.unavailable"\)\}/);
});

test("the unavailable message exists in every locale without dashes", () => {
  for (const locale of ["en", "ar", "ja"] as const) {
    const v = t(locale, "billing.unavailable");
    assert.notEqual(v, "billing.unavailable", locale);
    assert.doesNotMatch(v, /[-–—]/, locale);
  }
});
