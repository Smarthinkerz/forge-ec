// Supabase (service role) implementation of IngestStore. Every query is
// scoped by org_id because the service role bypasses RLS. supabase-js returns
// errors instead of throwing, so each one is turned into a thrown
// IngestUnavailableError and the handler answers 503 so the sender retries.
import type { SupabaseClient } from "@supabase/supabase-js";
import { IngestUnavailableError, type IngestStore } from "@/lib/ingest/handlers";

function check(error: unknown): void {
  if (error) throw new IngestUnavailableError();
}

export function supabaseIngestStore(db: SupabaseClient): IngestStore {
  return {
    async insertAuditLog(row) { check((await db.from("audit_log").insert(row)).error); },
    async insertTouchpoint(row) { check((await db.from("touchpoints").insert(row)).error); },
    async storeBelongsToOrg(storeId, orgId) {
      const { data, error } = await db.from("stores").select("id").eq("id", storeId).eq("org_id", orgId).maybeSingle();
      check(error);
      return Boolean(data);
    },
    async upsertProduct(row) {
      const { data, error } = await db.from("products")
        .update({ title: row.title, price: row.price, currency: row.currency, image_url: row.image_url, updated_at: row.updated_at })
        .eq("org_id", row.org_id).eq("store_id", row.store_id).eq("external_id", row.external_id)
        .select("id");
      // A failed update must not fall through to an insert, or it duplicates the product.
      check(error);
      if (!data || data.length === 0) check((await db.from("products").insert(row)).error);
    },
  };
}
