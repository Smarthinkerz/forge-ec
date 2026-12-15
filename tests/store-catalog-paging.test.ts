import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { ShopifyAdapter, WooCommerceAdapter, BigCommerceAdapter, MagentoAdapter } from "../lib/stores/real";
import { setResolverForTests, guardedFetch } from "../lib/stores/netguard";
import { MAX_CATALOG_PRODUCTS } from "../lib/stores/types";
import { syncProducts } from "../lib/stores/sync";
import { t } from "../lib/i18n";

// DNS and fetch are replaced with in memory stores. No network.
const realFetch = globalThis.fetch;
let calls: URL[] = [];
type Handler = (url: URL, init?: RequestInit) => unknown;
function serve(h: Handler) {
  calls = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push(url);
    const body = h(url, init);
    return body instanceof Response ? body : new Response(JSON.stringify(body));
  }) as typeof fetch;
}
beforeEach(() => setResolverForTests(async () => ["93.184.216.34"]));
afterEach(() => { globalThis.fetch = realFetch; setResolverForTests(); });

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const woo = { siteUrl: "shop.example.com", consumerKey: "ck", consumerSecret: "cs" };
const shopify = { shop: "demo.myshopify.com", accessToken: "t" };
const big = { storeHash: "abc", accessToken: "t" };
const magento = { baseUrl: "https://shop.example.com", accessToken: "t" };

const wooStore = (total: number): Handler => (url) => {
  if (url.pathname.endsWith("/settings/general")) return [{ id: "woocommerce_currency", value: "OMR" }];
  const size = Number(url.searchParams.get("per_page")), page = Number(url.searchParams.get("page") ?? 1);
  return ids(total).slice((page - 1) * size, page * size).map((id) => ({ id, name: `P${id}`, price: "5" }));
};

test("WooCommerce reads every page of published products", async () => {
  serve(wooStore(230));
  const p = await new WooCommerceAdapter().listProducts(woo);
  assert.equal(p.length, 230);
  assert.equal(p[229].externalId, "230");
  assert.equal(p[0].currency, "OMR");
  const reads = calls.filter((u) => u.pathname.endsWith("/products"));
  assert.equal(reads.length, 3);
  assert.ok(reads.every((u) => u.searchParams.get("status") === "publish"));
});

test("Shopify follows the cursor and reads active products only", async () => {
  const seen: { after: string | null; query: string }[] = [];
  serve((_u, init) => {
    const { query, variables } = JSON.parse(String(init?.body)) as { query: string; variables: { n: number; after: string | null } };
    seen.push({ after: variables.after, query });
    const start = variables.after ? Number(variables.after) : 0;
    const slice = ids(150).slice(start, start + variables.n);
    return { data: { shop: { currencyCode: "AED" }, products: {
      pageInfo: { hasNextPage: start + variables.n < 150, endCursor: String(start + variables.n) },
      edges: slice.map((id) => ({ node: { id, title: `P${id}`, variants: { edges: [{ node: { price: "9" } }] } } })),
    } } };
  });
  const p = await new ShopifyAdapter().listProducts(shopify);
  assert.equal(p.length, 150);
  assert.equal(p[0].currency, "AED");
  assert.deepEqual(seen.map((s) => s.after), [null, "100"]);
  assert.ok(seen.every((s) => s.query.includes("status:active")));
});

test("BigCommerce reads every page of visible products", async () => {
  serve((url) => {
    if (url.pathname.endsWith("/v2/store")) return { name: "Big", currency: "SAR" };
    const size = Number(url.searchParams.get("limit")), page = Number(url.searchParams.get("page"));
    return { data: ids(260).slice((page - 1) * size, page * size).map((id) => ({ id, name: `P${id}`, price: 3 })) };
  });
  const p = await new BigCommerceAdapter().listProducts(big);
  assert.equal(p.length, 260);
  assert.equal(p[0].currency, "SAR");
  assert.ok(calls.filter((u) => u.pathname.endsWith("/products")).every((u) => u.searchParams.get("is_visible") === "true"));
});

test("Magento stops at total_count although it repeats the last page, and skips hidden products", async () => {
  serve((url) => {
    if (url.pathname.endsWith("/storeConfigs")) return [{ base_currency_code: "USD" }];
    const size = Number(url.searchParams.get("searchCriteria[pageSize]"));
    const page = Math.min(Number(url.searchParams.get("searchCriteria[currentPage]")), 2);
    return { total_count: 200, items: ids(200).slice((page - 1) * size, page * size).map((id) => ({ sku: `S${id}`, name: `P${id}`, price: 1 })) };
  });
  const p = await new MagentoAdapter().listProducts(magento);
  assert.equal(p.length, 200);
  const reads = calls.filter((u) => u.pathname.endsWith("/products"));
  assert.equal(reads.length, 2);
  assert.equal(reads[0].searchParams.get("searchCriteria[filter_groups][0][filters][0][field]"), "status");
  assert.equal(reads[0].searchParams.get("searchCriteria[filter_groups][1][filters][0][field]"), "visibility");
});

test("a store that ignores the page number does not loop, and products are kept once", async () => {
  serve((url) => (url.pathname.endsWith("/settings/general") ? [] : ids(100).map((id) => ({ id, name: `P${id}` }))));
  const p = await new WooCommerceAdapter().listProducts(woo);
  assert.equal(p.length, 100);
  assert.equal(calls.filter((u) => u.pathname.endsWith("/products")).length, 2);
});

test("one sync reads at most the catalog cap", async () => {
  serve(wooStore(MAX_CATALOG_PRODUCTS + 500));
  assert.equal((await new WooCommerceAdapter().listProducts(woo)).length, MAX_CATALOG_PRODUCTS);
});

test("a failed later page fails the sync, so the saved catalog is not replaced by part of it", async () => {
  const ok = wooStore(230);
  serve((url, init) => (url.searchParams.get("page") === "2" ? new Response("busy", { status: 503 }) : ok(url, init)));
  await assert.rejects(syncProducts("woocommerce", woo), /WooCommerce API 503/);
});

test("the whole catalog is synced by default and long descriptions are clipped", async () => {
  const ok = wooStore(120);
  serve((url, init) => {
    const body = ok(url, init);
    return url.pathname.endsWith("/products") ? (body as object[]).map((p) => ({ ...p, description: "x".repeat(5000) })) : body;
  });
  const r = await syncProducts("woocommerce", woo);
  assert.equal(r.products.length, 120);
  assert.equal(r.products[0].description.length, 1000);
});

test("a store that does not answer gives a clear error", async () => {
  let signal: AbortSignal | null | undefined;
  globalThis.fetch = (async (_i: unknown, init?: RequestInit) => {
    signal = init?.signal;
    throw new DOMException("timed out", "TimeoutError");
  }) as typeof fetch;
  await assert.rejects(guardedFetch("https://shop.example.com/x"), /did not answer in time/);
  assert.ok(signal instanceof AbortSignal);
});

test("new catalog strings exist in en, ar and ja", () => {
  for (const l of ["en", "ar", "ja"] as const) {
    for (const k of ["stores.catalogCap", "stores.catalogEmpty", "stores.showMore", "stores.shownOf"]) assert.notEqual(t(l, k), k, `${l} ${k}`);
    assert.match(t(l, "stores.shownOf"), /\{shown\}/);
    assert.match(t(l, "stores.shownOf"), /\{total\}/);
  }
});
