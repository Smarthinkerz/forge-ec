// lib/stores/real.ts
// Live store adapters. Each makes real API calls using the credentials supplied
// from the Stores page. The registry routes here automatically once the required
// credentials are present; otherwise it falls back to the sandbox adapter.

import type { StoreAdapter, StoreCredentials, StoreInfo, AdapterProduct, Platform } from "@/lib/stores/types";
import { MAX_CATALOG_PRODUCTS } from "@/lib/stores/types";
import { guardedFetch, BlockedHostError } from "@/lib/stores/netguard";

// ---- helpers ---------------------------------------------------------------

function stripHtml(s: string | null | undefined): string {
  return (s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function normalizeUrl(u: string): string {
  let v = (u || "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  return v;
}
function hostOf(u: string): string {
  try { return new URL(normalizeUrl(u)).host; } catch { return u; }
}
async function asError(res: Response, platform: string): Promise<never> {
  let detail = "";
  try { detail = (await res.text()).slice(0, 300); } catch { /* ignore */ }
  throw new Error(`${platform} API ${res.status} ${res.statusText}${detail ? `: ${detail}` : ""}`);
}

/**
 * Reads a catalog page by page until the platform says there is no more or
 * `limit` is reached. A failed page fails the whole read: a partial catalog
 * would replace, and so delete, the products that were not read. Products that
 * move between pages while we read are kept once.
 */
async function readPages(
  limit: number,
  readPage: (page: number) => Promise<{ products: AdapterProduct[]; more: boolean }>,
): Promise<AdapterProduct[]> {
  const byId = new Map<string, AdapterProduct>();
  for (let page = 1; byId.size < limit; page++) {
    const before = byId.size;
    const { products, more } = await readPage(page);
    for (const p of products) if (!byId.has(p.externalId)) byId.set(p.externalId, p);
    // A page with nothing new means the platform is repeating itself.
    if (!more || byId.size === before) break;
  }
  return [...byId.values()].slice(0, limit);
}

abstract class RealAdapterBase implements StoreAdapter {
  abstract platform: Platform;
  abstract requiredCredentials: string[];
  isConfigured(creds: StoreCredentials): boolean {
    return this.requiredCredentials.every((k) => Boolean(creds[k] && String(creds[k]).trim()));
  }
  abstract getStoreInfo(creds: StoreCredentials): Promise<StoreInfo>;
  abstract listProducts(creds: StoreCredentials, limit?: number): Promise<AdapterProduct[]>;
}

// Shapes of the third party JSON we read. Every field is optional because the
// payload comes from outside; callers fall back to safe defaults.
interface ShopifyProductNode {
  id: string | number; title?: string; description?: string;
  featuredImage?: { url?: string } | null;
  variants?: { edges?: { node?: { price?: string | number } }[] };
}
interface WooSetting { id?: string; value?: string }
interface WooProduct {
  id: string | number; name?: string; short_description?: string; description?: string;
  price?: string | number; images?: { src?: string }[]; tags?: { name?: string }[];
}
interface BigCommerceImage { is_thumbnail?: boolean; url_standard?: string; url_thumbnail?: string }
interface BigCommerceProduct { id: string | number; name?: string; description?: string; price?: string | number; images?: BigCommerceImage[] }
interface MagentoAttribute { attribute_code?: string; value?: unknown }
interface MagentoProduct {
  id?: string | number; sku?: string; name?: string; price?: string | number;
  custom_attributes?: MagentoAttribute[]; media_gallery_entries?: { file?: string }[];
}

interface PageInfo { hasNextPage?: boolean; endCursor?: string | null }

// Only products a shopper can see are read: ads must not promote drafts,
// archived or hidden products.

// ---- Shopify (Admin GraphQL API) -------------------------------------------
// Creds: shop (your-store.myshopify.com), accessToken (Admin API access token).
export class ShopifyAdapter extends RealAdapterBase {
  platform: Platform = "shopify";
  requiredCredentials = ["shop", "accessToken"];

  private endpoint(creds: StoreCredentials): string {
    const shop = (creds.shop || "").trim().toLowerCase().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)) {
      throw new BlockedHostError("Shopify store domain must look like your-store.myshopify.com.");
    }
    return `https://${shop}/admin/api/2024-10/graphql.json`;
  }
  private async gql(creds: StoreCredentials, query: string, variables?: Record<string, unknown>) {
    const res = await guardedFetch(this.endpoint(creds), {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": creds.accessToken },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });
    if (!res.ok) await asError(res, "Shopify");
    const json = await res.json();
    if (json.errors) throw new Error(`Shopify: ${JSON.stringify(json.errors).slice(0, 300)}`);
    return json.data;
  }

  async getStoreInfo(creds: StoreCredentials): Promise<StoreInfo> {
    const data = await this.gql(creds, `{ shop { name currencyCode } }`);
    return { name: data.shop.name, domain: creds.shop, productCount: 0, currency: data.shop.currencyCode || "USD" };
  }

  async listProducts(creds: StoreCredentials, limit = MAX_CATALOG_PRODUCTS): Promise<AdapterProduct[]> {
    const size = Math.min(limit, 100);
    let after: string | null = null;
    return readPages(limit, async () => {
      const data: {
        shop?: { currencyCode?: string };
        products?: { edges?: { node: ShopifyProductNode }[]; pageInfo?: PageInfo };
      } = await this.gql(
        creds,
        `query($n:Int!,$after:String){
          shop { currencyCode }
          products(first:$n, after:$after, query:"status:active"){
            pageInfo{ hasNextPage endCursor }
            edges{ node{
              id title description featuredImage{ url }
              variants(first:1){ edges{ node{ price } } }
            } }
          }
        }`,
        { n: size, after },
      );
      const currency = data.shop?.currencyCode || "USD";
      const products = (data.products?.edges ?? []).map(({ node: n }) => {
        const price = Number(n.variants?.edges?.[0]?.node?.price ?? 0);
        return {
          externalId: String(n.id),
          title: n.title ?? "",
          description: stripHtml(n.description),
          price: isFinite(price) ? price : 0,
          currency,
          imageUrl: n.featuredImage?.url || "",
          tags: [],
        } as AdapterProduct;
      });
      after = data.products?.pageInfo?.endCursor ?? null;
      return { products, more: Boolean(data.products?.pageInfo?.hasNextPage && after) };
    });
  }
}

// ---- WooCommerce (REST v3, Basic auth) -------------------------------------
// Creds: siteUrl (https://yourstore.com), consumerKey (ck_…), consumerSecret (cs_…).
export class WooCommerceAdapter extends RealAdapterBase {
  platform: Platform = "woocommerce";
  requiredCredentials = ["siteUrl", "consumerKey", "consumerSecret"];

  private base(creds: StoreCredentials) { return `${normalizeUrl(creds.siteUrl)}/wp-json/wc/v3`; }
  private auth(creds: StoreCredentials) {
    return "Basic " + Buffer.from(`${creds.consumerKey}:${creds.consumerSecret}`).toString("base64");
  }
  private async currency(creds: StoreCredentials): Promise<string> {
    try {
      const res = await guardedFetch(`${this.base(creds)}/settings/general`, {
        headers: { Authorization: this.auth(creds) }, cache: "no-store",
      });
      if (!res.ok) return "USD";
      const arr = await res.json();
      const row = Array.isArray(arr) ? (arr as WooSetting[]).find((x) => x.id === "woocommerce_currency") : null;
      return row?.value || "USD";
    } catch { return "USD"; }
  }

  async getStoreInfo(creds: StoreCredentials): Promise<StoreInfo> {
    // Validate creds with a cheap call; throws clear error on bad keys.
    const res = await guardedFetch(`${this.base(creds)}/products?per_page=1`, {
      headers: { Authorization: this.auth(creds) }, cache: "no-store",
    });
    if (!res.ok) await asError(res, "WooCommerce");
    const total = Number(res.headers.get("x-wp-total") || 0);
    return { name: hostOf(creds.siteUrl), domain: hostOf(creds.siteUrl), productCount: total, currency: await this.currency(creds) };
  }

  async listProducts(creds: StoreCredentials, limit = MAX_CATALOG_PRODUCTS): Promise<AdapterProduct[]> {
    const size = Math.min(limit, 100);
    const currency = await this.currency(creds);
    return readPages(limit, async (page) => {
      const res = await guardedFetch(
        `${this.base(creds)}/products?per_page=${size}&page=${page}&status=publish&orderby=id&order=desc`,
        { headers: { Authorization: this.auth(creds) }, cache: "no-store" },
      );
      if (!res.ok) await asError(res, "WooCommerce");
      const items = await res.json();
      const list = Array.isArray(items) ? (items as WooProduct[]) : [];
      const products = list.map((p) => ({
        externalId: String(p.id),
        title: p.name ?? "",
        description: stripHtml(p.short_description || p.description),
        price: Number(p.price || 0) || 0,
        currency,
        imageUrl: p.images?.[0]?.src || "",
        tags: (p.tags ?? []).map((t) => t.name).filter(Boolean),
      } as AdapterProduct));
      return { products, more: list.length === size };
    });
  }
}

// ---- BigCommerce (REST v3) -------------------------------------------------
// Creds: storeHash, accessToken (X-Auth-Token).
export class BigCommerceAdapter extends RealAdapterBase {
  platform: Platform = "bigcommerce";
  requiredCredentials = ["storeHash", "accessToken"];

  private hash(creds: StoreCredentials): string {
    const h = (creds.storeHash || "").trim().toLowerCase();
    if (!/^[a-z0-9]+$/.test(h)) throw new BlockedHostError("BigCommerce store hash may only contain letters and numbers.");
    return h;
  }

  private headers(creds: StoreCredentials) {
    return { "X-Auth-Token": creds.accessToken, Accept: "application/json", "Content-Type": "application/json" };
  }
  private async store(creds: StoreCredentials): Promise<{ name: string; currency: string }> {
    const res = await guardedFetch(`https://api.bigcommerce.com/stores/${this.hash(creds)}/v2/store`, {
      headers: this.headers(creds), cache: "no-store",
    });
    if (!res.ok) await asError(res, "BigCommerce");
    const j = await res.json();
    return { name: j.name || creds.storeHash, currency: j.currency || "USD" };
  }

  async getStoreInfo(creds: StoreCredentials): Promise<StoreInfo> {
    const s = await this.store(creds);
    return { name: s.name, domain: creds.storeHash, productCount: 0, currency: s.currency };
  }

  async listProducts(creds: StoreCredentials, limit = MAX_CATALOG_PRODUCTS): Promise<AdapterProduct[]> {
    const size = Math.min(limit, 250);
    const currency = (await this.store(creds).catch(() => ({ currency: "USD" }))).currency;
    return readPages(limit, async (page) => {
      const res = await guardedFetch(
        `https://api.bigcommerce.com/stores/${this.hash(creds)}/v3/catalog/products?limit=${size}&page=${page}&is_visible=true&sort=id&direction=desc&include=images`,
        { headers: this.headers(creds), cache: "no-store" },
      );
      if (!res.ok) await asError(res, "BigCommerce");
      const j = await res.json();
      const list = (j.data ?? []) as BigCommerceProduct[];
      const products = list.map((p) => {
        const img = (p.images ?? []).find((i) => i.is_thumbnail) ?? p.images?.[0];
        return {
          externalId: String(p.id),
          title: p.name ?? "",
          description: stripHtml(p.description),
          price: Number(p.price || 0) || 0,
          currency,
          imageUrl: img?.url_standard || img?.url_thumbnail || "",
          tags: [],
        } as AdapterProduct;
      });
      return { products, more: list.length === size };
    });
  }
}

// ---- Magento 2 (REST) ------------------------------------------------------
// Creds: baseUrl (https://yourstore.com), accessToken (integration token).
export class MagentoAdapter extends RealAdapterBase {
  platform: Platform = "magento";
  requiredCredentials = ["baseUrl", "accessToken"];

  private rest(creds: StoreCredentials) { return `${normalizeUrl(creds.baseUrl)}/rest/V1`; }
  private headers(creds: StoreCredentials) {
    return { Authorization: `Bearer ${creds.accessToken}`, Accept: "application/json" };
  }
  private async currency(creds: StoreCredentials): Promise<string> {
    try {
      const res = await guardedFetch(`${this.rest(creds)}/store/storeConfigs`, { headers: this.headers(creds), cache: "no-store" });
      if (!res.ok) return "USD";
      const arr = await res.json();
      return arr?.[0]?.base_currency_code || "USD";
    } catch { return "USD"; }
  }

  async getStoreInfo(creds: StoreCredentials): Promise<StoreInfo> {
    const res = await guardedFetch(`${this.rest(creds)}/products?searchCriteria[pageSize]=1`, {
      headers: this.headers(creds), cache: "no-store",
    });
    if (!res.ok) await asError(res, "Magento");
    const j = await res.json();
    return { name: hostOf(creds.baseUrl), domain: hostOf(creds.baseUrl), productCount: Number(j.total_count || 0), currency: await this.currency(creds) };
  }

  async listProducts(creds: StoreCredentials, limit = MAX_CATALOG_PRODUCTS): Promise<AdapterProduct[]> {
    const size = Math.min(limit, 100);
    const currency = await this.currency(creds);
    const base = normalizeUrl(creds.baseUrl);
    // Enabled (status 1) and visible on their own (visibility 1 is the hidden
    // size or color variant of another product).
    const criteria = [
      "searchCriteria[filter_groups][0][filters][0][field]=status",
      "searchCriteria[filter_groups][0][filters][0][value]=1",
      "searchCriteria[filter_groups][0][filters][0][condition_type]=eq",
      "searchCriteria[filter_groups][1][filters][0][field]=visibility",
      "searchCriteria[filter_groups][1][filters][0][value]=1",
      "searchCriteria[filter_groups][1][filters][0][condition_type]=neq",
      "searchCriteria[sortOrders][0][field]=entity_id",
      "searchCriteria[sortOrders][0][direction]=DESC",
      `searchCriteria[pageSize]=${size}`,
    ].join("&");
    return readPages(limit, async (page) => {
      const res = await guardedFetch(
        `${this.rest(creds)}/products?${criteria}&searchCriteria[currentPage]=${page}`,
        { headers: this.headers(creds), cache: "no-store" },
      );
      if (!res.ok) await asError(res, "Magento");
      const j = await res.json();
      const products = ((j.items ?? []) as MagentoProduct[]).map((p) => {
        const attrs: MagentoAttribute[] = p.custom_attributes ?? [];
        const desc = attrs.find((a) => a.attribute_code === "short_description" || a.attribute_code === "description")?.value;
        const file = p.media_gallery_entries?.[0]?.file;
        return {
          externalId: String(p.sku ?? p.id),
          title: p.name ?? "",
          description: stripHtml(typeof desc === "string" ? desc : ""),
          price: Number(p.price || 0) || 0,
          currency,
          imageUrl: file ? `${base}/media/catalog/product${file}` : "",
          tags: [],
        } as AdapterProduct;
      });
      // Past the last page Magento answers with the last page again, so the
      // end comes from total_count and not from a short page.
      return { products, more: page * size < Number(j.total_count || 0) };
    });
  }
}
