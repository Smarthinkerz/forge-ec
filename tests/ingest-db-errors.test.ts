import { test } from "node:test";
import assert from "node:assert/strict";
import { handleTrack, handleStoreWebhook, IngestUnavailableError, type IngestStore } from "../lib/ingest/handlers";
import { supabaseIngestStore } from "../lib/ingest/supabase-store";

// Ingest with a database that fails. Handlers run with in memory stores and a
// fake supabase-js builder; nothing leaves the process.
const ORG = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";

function store(overrides: Partial<IngestStore> = {}): IngestStore {
  return {
    insertAuditLog: async () => {},
    insertTouchpoint: async () => {},
    storeBelongsToOrg: async () => true,
    upsertProduct: async () => {},
    ...overrides,
  };
}
const down = async () => { throw new IngestUnavailableError(); };
const ctx = (s: IngestStore) => ({ persist: true, keyOrgId: ORG, store: s });
const event = { event: "purchase", value: 10, conversion_id: "33333333-3333-4333-8333-333333333333", channel: "meta" };
const webhook = { store_id: STORE, product: { external_id: "p1", title: "Mug", price: 9 } };

test("track answers 503 with Retry-After when the audit write fails", async () => {
  const r = await handleTrack(event, ctx(store({ insertAuditLog: down })));
  assert.equal(r.status, 503);
  assert.deepEqual(r.body, { error: "unavailable" });
  assert.equal(r.headers?.["Retry-After"], "30");
});

test("track answers 503 when the touchpoint write fails", async () => {
  assert.equal((await handleTrack(event, ctx(store({ insertTouchpoint: down })))).status, 503);
});

test("store webhook answers 503, not 404, when the store lookup fails", async () => {
  const r = await handleStoreWebhook(webhook, ctx(store({ storeBelongsToOrg: down })));
  assert.equal(r.status, 503);
});

test("store webhook answers 503 when the product write fails", async () => {
  assert.equal((await handleStoreWebhook(webhook, ctx(store({ upsertProduct: down })))).status, 503);
});

test("healthy writes still answer 200 and an unknown store 404", async () => {
  assert.equal((await handleTrack(event, ctx(store()))).status, 200);
  assert.equal((await handleStoreWebhook(webhook, ctx(store()))).status, 200);
  assert.equal((await handleStoreWebhook(webhook, ctx(store({ storeBelongsToOrg: async () => false })))).status, 404);
});

// Minimal supabase-js builder fake: every call resolves to the scripted reply.
function fakeDb(replies: Record<string, { data: unknown; error: unknown }>) {
  const calls: string[] = [];
  const from = (table: string) => {
    let op = "select";
    const q = {
      select: () => q,
      insert: () => { op = op === "update" ? op : "insert"; return q; },
      update: () => { op = "update"; return q; },
      eq: () => q,
      maybeSingle: async () => { calls.push(`${table}.${op}`); return replies[`${table}.${op}`] ?? { data: null, error: null }; },
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => {
        calls.push(`${table}.${op}`);
        return Promise.resolve(replies[`${table}.${op}`] ?? { data: null, error: null }).then(res, rej);
      },
    };
    return q;
  };
  return { db: { from } as never, calls };
}
const err = { data: null, error: { message: "db error" } };
const row = { org_id: ORG, store_id: STORE, external_id: "p1", title: "Mug", price: 9, currency: "USD", image_url: null, updated_at: "2026-01-01T00:00:00.000Z" };

test("supabase store throws on insert, lookup and update errors", async () => {
  await assert.rejects(supabaseIngestStore(fakeDb({ "audit_log.insert": err }).db).insertAuditLog({ org_id: ORG, action: "track", meta: {} }), IngestUnavailableError);
  await assert.rejects(
    supabaseIngestStore(fakeDb({ "touchpoints.insert": err }).db).insertTouchpoint({ org_id: ORG, conversion_id: "c", channel: "meta", days_before: 0, revenue: 0, converted: true }),
    IngestUnavailableError,
  );
  await assert.rejects(supabaseIngestStore(fakeDb({ "stores.select": err }).db).storeBelongsToOrg(STORE, ORG), IngestUnavailableError);
});

test("a failed product update does not fall through to a duplicate insert", async () => {
  const { db, calls } = fakeDb({ "products.update": err });
  await assert.rejects(supabaseIngestStore(db).upsertProduct(row), IngestUnavailableError);
  assert.deepEqual(calls, ["products.update"]);
});

test("a product that is not found is inserted, and an insert error throws", async () => {
  const ok = fakeDb({ "products.update": { data: [], error: null } });
  await supabaseIngestStore(ok.db).upsertProduct(row);
  assert.deepEqual(ok.calls, ["products.update", "products.insert"]);
  const bad = fakeDb({ "products.update": { data: [], error: null }, "products.insert": err });
  await assert.rejects(supabaseIngestStore(bad.db).upsertProduct(row), IngestUnavailableError);
});
