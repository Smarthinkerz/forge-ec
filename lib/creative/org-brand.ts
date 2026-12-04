// Resolves the brand used by the creative studio on the server. A signed in
// org's saved white label name and accent (Settings) are used for generated
// banners; the caller never supplies a brand. Demo mode keeps the sample brand.
import { DEFAULT_BRAND } from "@/lib/creative/brand";
import type { BrandProfile } from "@/lib/creative/types";
import { DEFAULT_ACCENT, loadBranding, type BrandingState } from "@/lib/settings/branding";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOrgContext, type OrgContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Saved branding on top of the default tone, guardrails and primary color. */
export function brandFromBranding(b: BrandingState): BrandProfile {
  return { ...DEFAULT_BRAND, name: b.brandName, accentColor: b.brandAccent };
}

export interface CreativeBrandDeps {
  configured: () => boolean;
  org: () => Promise<OrgContext | null>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: () => Promise<{ from: (table: string) => any }>;
}

const defaultDeps: CreativeBrandDeps = {
  configured: isSupabaseConfigured,
  org: getOrgContext,
  db: createClient,
};

/**
 * Brand for generation. With a database and a signed in org, the org's saved
 * branding is used; if it cannot be read, the org name with the default accent
 * is used so generation still works. Otherwise the sample brand.
 */
export async function getCreativeBrand(deps: CreativeBrandDeps = defaultDeps): Promise<BrandProfile> {
  if (!deps.configured()) return DEFAULT_BRAND;
  const org = await deps.org();
  if (!org) return DEFAULT_BRAND;
  try {
    return brandFromBranding(await loadBranding(await deps.db(), org.orgId, org.orgName));
  } catch {
    return brandFromBranding({ brandName: org.orgName, brandAccent: DEFAULT_ACCENT });
  }
}
