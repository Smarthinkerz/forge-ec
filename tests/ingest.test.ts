import { test } from "node:test";
import assert from "node:assert/strict";
import { handleTrack, handleStoreWebhook, type IngestStore } from "../lib/ingest/handlers";

const ORG = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const STORE = "33333333-3333-4333-8333-333333333333";
const CONV = "44444444-4444-4444-8444-444444444444";

function memStore(stores: Record<string, string> = { [STORE]: ORG }) {
  type Row = Record<string, unknown> & { meta?: Record<string, unknown> };
  const audit: Row[] = [], touch: Row[] = [], products: Row[] = [];
  const s: IngestStore = {
    async insertAuditLog(r) { audit.push(r as unknown as Row); },
    async insertTouchpoint(r) { touch.push(r as unknown as Row); },
    async storeBelongsToOrg(id, org) { return stores[id] === org; },
    async upsertProduct(r) {
      const i = products.findIndex((p) => p.org_id === r.org_id && p.store_id === r.store_id && p.external_id === r.external_id);
      if (i >= 0) products[i] = { ...products[i], ...r }; else products.push(r as unknown as Row);
    },
  };
  return { s, audit, touch, products };
}

test("track: demo mode accepts but persists nothing", async () => {
  const r = await handleTrack({ event: "purchase" }, { persist: false, keyOrgId: null });
  assert.equal(r.status, 200);
  assert.match(String(r.body.note), /demo/);
});

test("track: rejects invalid payloads", async () => {
  const m = memStore();
  const r = await handleTrack({ event: "" }, { persist: true, keyOrgId: ORG, store: m.s });
  assert.equal(r.status, 422);
  assert.equal(m.audit.length, 0);
});

test("track: requires an api key when persisting", async () => {
  const m = memStore();
  const r = await handleTrack({ event: "purchase", org_id: ORG }, { persist: true, keyOrgId: null, store: m.s });
  assert.equal(r.status, 401);
  assert.equal(m.audit.length, 0);
});

test("track: refuses writes into another org", async () => {
  const m = memStore();
  const r = await handleTrack({ event: "purchase", org_id: OTHER, conversion_id: CONV, channel: "meta" }, { persist: true, keyOrgId: ORG, store: m.s });
  assert.equal(r.status, 403);
  assert.equal(m.audit.length + m.touch.length, 0);
});

test("track: writes are scoped to the key's org and meta cannot override trusted fields", async () => {
  const m = memStore();
  const r = await handleTrack(
    { event: "purchase", value: 42, conversion_id: CONV, channel: "google", meta: { event: "spoofed", extra: 1 } },
    { persist: true, keyOrgId: ORG, store: m.s },
  );
  assert.equal(r.status, 200);
  assert.equal(m.audit[0].org_id, ORG);
  assert.equal(m.audit[0].meta?.event, "purchase");
  assert.equal(m.audit[0].meta?.extra, 1);
  assert.deepEqual(m.touch[0], { org_id: ORG, conversion_id: CONV, channel: "google", days_before: 0, revenue: 42, converted: true });
});

const product = { external_id: "sku-1", title: "Tee", price: 10 };

test("store webhook: requires an api key when persisting", async () => {
  const m = memStore();
  const r = await handleStoreWebhook({ store_id: STORE, product }, { persist: true, keyOrgId: null, store: m.s });
  assert.equal(r.status, 401);
  assert.equal(m.products.length, 0);
});

test("store webhook: refuses a store owned by another org", async () => {
  const m = memStore({ [STORE]: OTHER });
  const r = await handleStoreWebhook({ store_id: STORE, product }, { persist: true, keyOrgId: ORG, store: m.s });
  assert.equal(r.status, 404);
  assert.equal(m.products.length, 0);
});

test("store webhook: refuses a mismatched org_id", async () => {
  const m = memStore();
  const r = await handleStoreWebhook({ org_id: OTHER, store_id: STORE, product }, { persist: true, keyOrgId: ORG, store: m.s });
  assert.equal(r.status, 403);
});

test("store webhook: upserts by external_id instead of duplicating", async () => {
  const m = memStore();
  const ctx = { persist: true, keyOrgId: ORG, store: m.s };
  assert.equal((await handleStoreWebhook({ store_id: STORE, product }, ctx)).status, 200);
  assert.equal((await handleStoreWebhook({ store_id: STORE, product: { ...product, title: "Tee v2" } }, ctx)).status, 200);
  assert.equal(m.products.length, 1);
  assert.equal(m.products[0].title, "Tee v2");
  assert.equal(m.products[0].org_id, ORG);
});
