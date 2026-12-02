import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { saveConnectedStore, replaceCatalog, removeStore } from "../lib/stores/persist";
import type { AdapterProduct } from "../lib/stores/types";

// An in memory stand in for the supabase-js query builder. No network.
type Row = Record<string, unknown>;
type Op = "select" | "insert" | "update" | "delete";

function fakeDb(fail: Set<string> = new Set(), seed: Record<string, Row[]> = {}) {
  const tables: Record<string, Row[]> = { stores: [], products: [], ...structuredClone(seed) };
  let n = 0;
  const from = (table: string) => {
    let op: Op = "select";
    let payload: Row | Row[] | null = null;
    const filters: ((r: Row) => boolean)[] = [];
    const run = () => {
      if (fail.has(`${table}.${op}`)) return { data: null, error: { message: "db error" } };
      const match = (r: Row) => filters.every((f) => f(r));
      if (op === "insert") {
        const rows = (Array.isArray(payload) ? payload : [payload]).map((p) => ({ id: `${table}-${++n}`, ...p }));
        tables[table].push(...rows);
        return { data: rows[0], error: null };
      }
      if (op === "delete") { tables[table] = tables[table].filter((r) => !match(r)); return { data: null, error: null }; }
      if (op === "update") { tables[table].filter(match).forEach((r) => Object.assign(r, payload)); return { data: null, error: null }; }
      return { data: tables[table].find(match) ?? null, error: null };
    };
    const q = {
      select: () => q,
      insert: (p: Row | Row[]) => { op = "insert"; payload = p; return q; },
      update: (p: Row) => { op = "update"; payload = p; return q; },
      delete: () => { op = "delete"; return q; },
      eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return q; },
      lt: (k: string, v: string) => { filters.push((r) => String(r[k]) < v); return q; },
      single: async () => run(),
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(run()).then(res, rej),
    };
    return q;
  };
  return { db: { from } as never, tables };
}

const ORG = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const products = [
  { externalId: "p1", title: "Mug", price: 9, currency: "USD" },
  { externalId: "p2", title: "Tee", price: 19, currency: "USD" },
] as AdapterProduct[];
const store = { name: "Demo", domain: "demo.example" };

test("connect saves the store and its catalog", async () => {
  const { db, tables } = fakeDb();
  assert.equal(await saveConnectedStore(db, ORG, "shopify", store, products, null), true);
  assert.equal(tables.stores.length, 1);
  assert.equal(tables.products.length, 2);
});

test("connect does not report a store as saved when the store insert fails", async () => {
  const { db, tables } = fakeDb(new Set(["stores.insert"]));
  assert.equal(await saveConnectedStore(db, ORG, "shopify", store, products, null), false);
  assert.equal(tables.products.length, 0);
});

test("connect removes the store row when its catalog cannot be saved", async () => {
  const { db, tables } = fakeDb(new Set(["products.insert"]));
  assert.equal(await saveConnectedStore(db, ORG, "shopify", store, products, null), false);
  assert.equal(tables.stores.length, 0);
});

const old = { id: "old-1", org_id: ORG, store_id: STORE, title: "Old", updated_at: "2020-01-01T00:00:00.000Z" };
const seed = () => ({ stores: [{ id: STORE, org_id: ORG, last_synced_at: null }], products: [old] });

test("resync replaces the catalog and stamps the store", async () => {
  const { db, tables } = fakeDb(new Set(), seed());
  assert.equal(await replaceCatalog(db, ORG, STORE, products), true);
  assert.deepEqual(tables.products.map((p) => p.title).sort(), ["Mug", "Tee"]);
  assert.ok(tables.stores[0].last_synced_at);
});

test("a failed resync insert keeps the previous catalog and reports failure", async () => {
  const { db, tables } = fakeDb(new Set(["products.insert"]), seed());
  assert.equal(await replaceCatalog(db, ORG, STORE, products), false);
  assert.deepEqual(tables.products.map((p) => p.id), ["old-1"]);
});

test("a failed prune or store update is reported", async () => {
  for (const f of ["products.delete", "stores.update"]) {
    const { db } = fakeDb(new Set([f]), seed());
    assert.equal(await replaceCatalog(db, ORG, STORE, products), false, f);
  }
});

test("delete reports a database error", async () => {
  assert.equal(await removeStore(fakeDb(new Set(["stores.delete"]), seed()).db, ORG, STORE), false);
  const ok = fakeDb(new Set(), seed());
  assert.equal(await removeStore(ok.db, ORG, STORE), true);
  assert.equal(ok.tables.stores.length, 0);
});

test("a thrown client error is reported as failure", async () => {
  const db = { from: () => { throw new Error("network down"); } } as never;
  assert.equal(await saveConnectedStore(db, ORG, "shopify", store, products, null), false);
  assert.equal(await replaceCatalog(db, ORG, STORE, products), false);
  assert.equal(await removeStore(db, ORG, STORE), false);
});

test("resync no longer claims success after a failed write", () => {
  const src = readFileSync(new URL("../app/(app)/stores/actions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /still return what we pulled/);
  assert.match(src, /if \(!saved\) return storeFail\("syncSaveFailed", STORE_SYNC_SAVE_FAILED\)/);
  const msg = src.match(/STORE_SYNC_SAVE_FAILED = "([^"]+)"/)?.[1] ?? "";
  assert.ok(msg.length > 20);
  assert.doesNotMatch(msg, /[‐-―-]/);
});
