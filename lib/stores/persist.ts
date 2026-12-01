// Database writes for saved stores. supabase-js returns errors instead of
// throwing, so every step reads { error } and reports failure to the caller.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdapterProduct, Platform } from "@/lib/stores/types";

type Db = Pick<SupabaseClient, "from">;

function productRows(orgId: string, storeId: string, products: AdapterProduct[], stamp: string) {
  return products.map((p) => ({
    org_id: orgId, store_id: storeId, external_id: p.externalId,
    title: p.title, price: p.price, currency: p.currency, image_url: p.imageUrl ?? null,
    updated_at: stamp,
  }));
}

/** Save a newly connected store and its catalog. If the catalog cannot be
 *  written the store row is removed, so the org never sees an empty store. */
export async function saveConnectedStore(
  db: Db,
  orgId: string,
  platform: Platform,
  store: { name: string; domain: string },
  products: AdapterProduct[],
  credentialsEnc: string | null,
): Promise<boolean> {
  try {
    const now = new Date().toISOString();
    const { data: row, error } = await db
      .from("stores")
      .insert({
        org_id: orgId, platform, name: store.name, domain: store.domain, status: "connected",
        ...(credentialsEnc ? { credentials_enc: credentialsEnc } : {}),
        last_synced_at: now,
      })
      .select("id")
      .single();
    if (error || !row) return false;
    const storeId = (row as { id: string }).id;
    if (products.length) {
      const ins = await db.from("products").insert(productRows(orgId, storeId, products, now));
      if (ins.error) {
        await db.from("stores").delete().eq("id", storeId).eq("org_id", orgId);
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/** Replace a saved store's catalog. New rows are written first and older rows
 *  are pruned after, so a failed write keeps the previous catalog intact. */
export async function replaceCatalog(db: Db, orgId: string, storeId: string, products: AdapterProduct[]): Promise<boolean> {
  try {
    const stamp = new Date().toISOString();
    if (products.length) {
      const ins = await db.from("products").insert(productRows(orgId, storeId, products, stamp));
      if (ins.error) return false;
    }
    const prune = await db.from("products").delete().eq("store_id", storeId).eq("org_id", orgId).lt("updated_at", stamp);
    if (prune.error) return false;
    const upd = await db.from("stores").update({ last_synced_at: stamp }).eq("id", storeId).eq("org_id", orgId);
    return !upd.error;
  } catch {
    return false;
  }
}

/** Delete a saved store. Products go with it (on delete cascade). */
export async function removeStore(db: Db, orgId: string, storeId: string): Promise<boolean> {
  try {
    const { error } = await db.from("stores").delete().eq("id", storeId).eq("org_id", orgId);
    return !error;
  } catch {
    return false;
  }
}
