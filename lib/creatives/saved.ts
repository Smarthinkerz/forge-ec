// lib/creatives/saved.ts
// The creative studio saves a generated creative (headline, body, format and
// a hosted image URL when an image provider made one) to the org's creatives
// table and lists the newest ones, so work is still there after a reload.
// SVG previews are rendered on the fly and are not stored. Without a database
// (demo mode) or signed out, saving is off and the list is empty. A database
// error for a real org is reported as failed, never shown as an empty list.
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { QueryDb } from "@/lib/analytics-engine/source";
import type { CreativeFormat } from "@/lib/creative/types";
import { log } from "@/lib/observability/logger";

export const CREATIVES_LIMIT = 20;
export const CREATIVE_FORMATS = ["static", "carousel", "video", "ugc"] as const satisfies readonly CreativeFormat[];

export type SavedCreativeRow = {
  id: string; type: string; headline: string | null; body: string | null;
  asset_url: string | null; status: string; created_at: string;
};

export interface SavedCreative {
  id: string;
  format: CreativeFormat;
  headline: string;
  body: string;
  assetUrl: string | null;
  status: "draft" | "testing" | "live" | "archived";
  createdAt: string;
}

export interface SavedCreatives {
  creatives: SavedCreative[];
  failed: boolean;
  /** True when a signed in member can save (database configured and signed in). */
  enabled: boolean;
}

const httpsUrl = (s: string) => { try { return new URL(s).protocol === "https:"; } catch { return false; } };

export const saveCreativeSchema = z.object({
  headline: z.string().trim().min(1).max(200),
  body: z.string().trim().max(2000),
  format: z.enum(CREATIVE_FORMATS),
  assetUrl: z.string().trim().max(2000).refine(httpsUrl).optional().nullable(),
});
export type SaveCreativeInput = z.infer<typeof saveCreativeSchema>;

export function parseSaveCreative(input: unknown): { ok: true; input: SaveCreativeInput } | { ok: false } {
  const r = saveCreativeSchema.safeParse(input);
  return r.success ? { ok: true, input: r.data } : { ok: false };
}

export function toSavedCreative(row: SavedCreativeRow): SavedCreative {
  return {
    id: row.id,
    format: CREATIVE_FORMATS.find((f) => f === row.type) ?? "static",
    headline: row.headline ?? "",
    body: row.body ?? "",
    assetUrl: row.asset_url && httpsUrl(row.asset_url) ? row.asset_url : null,
    status: (["draft", "testing", "live", "archived"] as const).find((s) => s === row.status) ?? "draft",
    createdAt: row.created_at,
  };
}

const COLUMNS = "id, type, headline, body, asset_url, status, created_at";

/** Reads the org's newest creatives that are not archived. Throws on a database error. */
export async function fetchSavedCreatives(db: QueryDb, orgId: string): Promise<SavedCreativeRow[]> {
  const { data, error } = await db
    .from("creatives")
    .select(COLUMNS)
    .eq("org_id", orgId)
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .limit(CREATIVES_LIMIT);
  if (error) throw new Error(`creatives: ${error.message ?? "query failed"}`);
  return (data as SavedCreativeRow[] | null) ?? [];
}

/** Inserts a draft creative for the org. Throws on a database error. */
export async function insertCreative(db: QueryDb, orgId: string, input: SaveCreativeInput): Promise<SavedCreative> {
  const { data, error } = await db
    .from("creatives")
    .insert({
      org_id: orgId,
      type: input.format,
      headline: input.headline,
      body: input.body,
      asset_url: input.assetUrl ?? null,
      status: "draft",
    })
    .select(COLUMNS)
    .single();
  if (error || !data) throw new Error(`creatives: ${error?.message ?? "insert failed"}`);
  return toSavedCreative(data as SavedCreativeRow);
}

/**
 * Archives a saved creative, scoped to the org. Already archived rows are left
 * alone. Returns true only when a row was updated. Throws on a database error.
 */
export async function archiveCreative(db: QueryDb, orgId: string, id: string): Promise<boolean> {
  const { data, error } = await db
    .from("creatives")
    .update({ status: "archived" })
    .eq("id", id)
    .eq("org_id", orgId)
    .neq("status", "archived")
    .select("id");
  if (error) throw new Error(`creatives: ${error.message ?? "update failed"}`);
  return Array.isArray(data) && data.length > 0;
}

// Tests replace the request scoped client with an in memory fake.
let dbForTests: QueryDb | null = null;
export function setCreativesDbForTests(db?: QueryDb): void { dbForTests = db ?? null; }
export async function creativesDb(): Promise<QueryDb> { return dbForTests ?? createClient(); }

/** The signed in org's saved creatives; saving is off in demo mode or signed out. */
export async function getSavedCreatives(): Promise<SavedCreatives> {
  if (!isSupabaseConfigured()) return { creatives: [], failed: false, enabled: false };
  const org = await getOrgContext();
  if (!org) return { creatives: [], failed: false, enabled: false };
  try {
    const rows = await fetchSavedCreatives(await creativesDb(), org.orgId);
    return { creatives: rows.map(toSavedCreative), failed: false, enabled: true };
  } catch (err) {
    log("error", "creatives.load_failed", { error: err instanceof Error ? err.message : String(err) });
    return { creatives: [], failed: true, enabled: true };
  }
}
