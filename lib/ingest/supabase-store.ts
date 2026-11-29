// Supabase (service role) implementation of IngestStore. Every query is
// scoped by org_id because the service role bypasses RLS.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { IngestStore } from "@/lib/ingest/handlers";

export function supabaseIngestStore(db: SupabaseClient): IngestStore {
  return {
    async insertAuditLog(row) { await db.from("audit_log").insert(row); },
    async insertTouchpoint(row) { await db.from("touchpoints").insert(row); },
    async storeBelongsToOrg(storeId, orgId) {
      const { data } = await db.from("stores").select("id").eq("id", storeId).eq("org_id", orgId).maybeSingle();
      return Boolean(data);
    },
    async upsertProduct(row) {
      const { data } = await db.from("products")
        .update({ title: row.title, price: row.price, currency: row.currency, image_url: row.image_url, updated_at: row.updated_at })
        .eq("org_id", row.org_id).eq("store_id", row.store_id).eq("external_id", row.external_id)
        .select("id");
      if (!data || data.length === 0) await db.from("products").insert(row);
    },
  };
}
