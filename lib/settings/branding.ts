// Loads the org's saved white label branding for the settings form, so a
// saved brand name and accent are shown again instead of a placeholder.
// supabase-js returns errors instead of throwing, so the error is read.
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_BRAND } from "@/lib/creative/brand";

// One sample brand for the whole app (settings and creative studio).
export const DEFAULT_ACCENT = DEFAULT_BRAND.accentColor;
const HEX = /^#[0-9a-f]{6}$/i;

export interface BrandingState {
  brandName: string;
  brandAccent: string;
  /** True when the org is real but its saved branding could not be read. */
  unavailable?: boolean;
  /** True when the sample brand is shown (demo mode or signed out). */
  sample?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

/** Reads the saved branding. Falls back to the org name. Throws on a database error. */
export async function loadBranding(db: Db, orgId: string, orgName: string): Promise<BrandingState> {
  const { data, error } = await db.from("organizations").select("brand_name, brand_accent").eq("id", orgId).maybeSingle();
  if (error) throw new Error("branding: organization read failed");
  const row = (data ?? {}) as { brand_name?: unknown; brand_accent?: unknown };
  const name = typeof row.brand_name === "string" && row.brand_name.trim() ? row.brand_name.trim() : orgName;
  const accent = typeof row.brand_accent === "string" && HEX.test(row.brand_accent) ? row.brand_accent : DEFAULT_ACCENT;
  return { brandName: name, brandAccent: accent };
}

/** Branding for the settings screen. Demo mode keeps the sample brand. */
export async function getBranding(): Promise<BrandingState> {
  if (isSupabaseConfigured()) {
    const org = await getOrgContext();
    if (org) {
      try {
        return await loadBranding(await createClient(), org.orgId, org.orgName);
      } catch {
        return { brandName: org.orgName, brandAccent: DEFAULT_ACCENT, unavailable: true };
      }
    }
  }
  return { brandName: DEFAULT_BRAND.name, brandAccent: DEFAULT_ACCENT, sample: true };
}
