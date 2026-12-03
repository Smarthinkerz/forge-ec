import { test } from "node:test";
import assert from "node:assert/strict";
import { persistLaunchedCampaign, persistLaunchedCampaignId } from "../lib/campaigns/persist";
import type { LaunchedCampaign } from "../lib/campaigns/service";

// An in memory stand in for the supabase-js query builder. It records every
// call and never touches the network.
type Row = Record<string, unknown>;
type Fail = Partial<Record<"channels.select" | "channels.insert" | "campaigns.insert" | "metrics_daily.insert", boolean>>;

function fakeDb(fail: Fail = {}) {
  const tables: Record<string, Row[]> = { channels: [], campaigns: [], metrics_daily: [] };
  let n = 0;
  const err = { message: "db error", code: "XX000" };
  const from = (table: string) => {
    let op: "select" | "insert" | "delete" = "select";
    let payload: Row | null = null;
    const filters: [string, unknown][] = [];
    const run = () => {
      if (fail[`${table}.${op}` as keyof Fail]) return { data: null, error: err };
      if (op === "insert") {
        const row = { id: `${table}-${++n}`, ...payload };
        tables[table].push(row);
        return { data: row, error: null };
      }
      const match = (r: Row) => filters.every(([k, v]) => r[k] === v);
      if (op === "delete") {
        tables[table] = tables[table].filter((r) => !match(r));
        return { data: null, error: null };
      }
      return { data: tables[table].find(match) ?? null, error: null };
    };
    const q = {
      select: () => q,
      insert: (p: Row) => { op = "insert"; payload = p; return q; },
      delete: () => { op = "delete"; return q; },
      eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
      order: () => q,
      limit: () => q,
      single: async () => run(),
      maybeSingle: async () => run(),
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(run()).then(res, rej),
    };
    return q;
  };
  return { db: { from } as never, tables };
}

const ORG = "11111111-1111-4111-8111-111111111111";
const launched: LaunchedCampaign = {
  draft: { name: "Spring", objective: "sales", channel: "meta", budgetDaily: 20, currency: "USD" } as unknown as LaunchedCampaign["draft"],
  externalId: "ext-1",
  status: "active",
  result: { spend: 10, revenue: 30, impressions: 1000, clicks: 50, conversions: 3 } as unknown as LaunchedCampaign["result"],
  launchedAt: new Date().toISOString(),
};

test("a launch saves one campaign and its metrics", async () => {
  const { db, tables } = fakeDb();
  assert.equal(await persistLaunchedCampaign(db, ORG, launched), true);
  assert.equal(tables.channels.length, 1);
  assert.equal(tables.campaigns.length, 1);
  assert.equal(tables.campaigns[0].channel_id, tables.channels[0].id);
  assert.equal(tables.metrics_daily.length, 1);
});

test("persistLaunchedCampaignId returns the saved campaign id, or null when nothing was kept", async () => {
  const ok = fakeDb();
  assert.equal(await persistLaunchedCampaignId(ok.db, ORG, launched), ok.tables.campaigns[0].id);
  const bad = fakeDb({ "metrics_daily.insert": true });
  assert.equal(await persistLaunchedCampaignId(bad.db, ORG, launched), null);
  assert.equal(bad.tables.campaigns.length, 0);
});

test("repeat launches on the same platform reuse the org's channel row", async () => {
  const { db, tables } = fakeDb();
  await persistLaunchedCampaign(db, ORG, launched);
  await persistLaunchedCampaign(db, ORG, launched);
  await persistLaunchedCampaign(db, ORG, launched);
  assert.equal(tables.channels.length, 1);
  assert.equal(tables.campaigns.length, 3);
});

test("a failed metrics write is not reported as saved and leaves no half saved campaign", async () => {
  const { db, tables } = fakeDb({ "metrics_daily.insert": true });
  assert.equal(await persistLaunchedCampaign(db, ORG, launched), false);
  assert.equal(tables.campaigns.length, 0);
});

test("a failed campaign insert is not reported as saved", async () => {
  const { db } = fakeDb({ "campaigns.insert": true });
  assert.equal(await persistLaunchedCampaign(db, ORG, launched), false);
});

test("a failed channel lookup or insert is not reported as saved", async () => {
  for (const f of ["channels.select", "channels.insert"] as const) {
    const { db, tables } = fakeDb({ [f]: true });
    assert.equal(await persistLaunchedCampaign(db, ORG, launched), false, f);
    assert.equal(tables.campaigns.length, 0, f);
  }
});

test("a thrown client error is not reported as saved", async () => {
  const db = { from: () => { throw new Error("network down"); } } as never;
  assert.equal(await persistLaunchedCampaign(db, ORG, launched), false);
});

test("the launch action no longer upserts channels on id", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../app/(app)/campaigns/actions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /onConflict:\s*"id"/);
  assert.match(src, /persistLaunchedCampaign(Id)?\(/);
});
