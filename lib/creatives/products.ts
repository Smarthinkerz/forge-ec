// lib/creatives/products.ts
// Products the creative studio can generate for. A signed in org with a synced
// catalog picks from its own newest products (org scoped). Labeled sample
// products are offered only in demo mode, signed out, when the org has no
// products yet, or when the catalog could not be loaded (and the screen says so).
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { QueryDb } from "@/lib/analytics-engine/source";
import { log } from "@/lib/observability/logger";
import { SAMPLE_PRODUCTS, type StudioProduct } from "@/lib/creatives/sample-products";

export { SAMPLE_PRODUCTS, type StudioProduct };

export const STUDIO_PRODUCTS_LIMIT = 50;

export interface StudioProducts {
  products: StudioProduct[];
  /** True when the list is the labeled samples, not the org's catalog. */
  sample: boolean;
  /** True when the org's catalog could not be loaded. */
  failed: boolean;
}

export type ProductRow = { title: string | null; price: number | string | null; currency: string | null };

export function formatPrice(price: ProductRow["price"], currency: string | null): string {
  if (price === null || price === undefined || price === "") return "";
  const n = typeof price === "number" ? price : Number(price);
  if (!Number.isFinite(n) || n < 0) return "";
  const code = (currency ?? "USD").trim().toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: /^[A-Z]{3}$/.test(code) ? code : "USD" }).format(n);
  } catch {
    return n.toFixed(2);
  }
}

export function toStudioProduct(row: ProductRow): StudioProduct | null {
  const title = (row.title ?? "").trim().slice(0, 200);
  if (!title) return null;
  return { title, description: "", price: formatPrice(row.price, row.currency).slice(0, 32) };
}

/** Reads the org's newest products. Throws on a database error. */
export async function fetchStudioProducts(db: QueryDb, orgId: string): Promise<StudioProduct[]> {
  const { data, error } = await db
    .from("products")
    .select("title, price, currency")
    .eq("org_id", orgId)
    .order("updated_at", { ascending: false })
    .limit(STUDIO_PRODUCTS_LIMIT);
  if (error) throw new Error(`products: ${error.message ?? "query failed"}`);
  const seen = new Set<string>();
  const out: StudioProduct[] = [];
  for (const r of (data as ProductRow[] | null) ?? []) {
    const p = toStudioProduct(r);
    if (!p || seen.has(p.title)) continue;
    seen.add(p.title);
    out.push(p);
  }
  return out;
}

// Tests replace the request scoped client with an in memory fake.
let dbForTests: QueryDb | null = null;
export function setStudioProductsDbForTests(db?: QueryDb): void { dbForTests = db ?? null; }
async function productsDb(): Promise<QueryDb> { return dbForTests ?? createClient(); }

const samples = (failed = false): StudioProducts => ({ products: SAMPLE_PRODUCTS, sample: true, failed });

/** The signed in org's products for the creative studio, or labeled samples. */
export async function getStudioProducts(): Promise<StudioProducts> {
  if (!isSupabaseConfigured()) return samples();
  const org = await getOrgContext();
  if (!org) return samples();
  try {
    const products = await fetchStudioProducts(await productsDb(), org.orgId);
    return products.length ? { products, sample: false, failed: false } : samples();
  } catch (err) {
    log("error", "creative.products_load_failed", { error: err instanceof Error ? err.message : String(err) });
    return samples(true);
  }
}
