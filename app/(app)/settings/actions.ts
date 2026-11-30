"use server";
import { selectBillingProvider } from "@/lib/billing/providers";
import type { PlanId } from "@/lib/billing/plans";

export type CheckoutResponse =
  | { ok: true; provider: string; url?: string; simulated?: boolean }
  | { ok: false; provider: string; error: string };

export async function startCheckout(plan: PlanId, currency: string): Promise<CheckoutResponse> {
  const provider = selectBillingProvider();
  try {
    const res = await provider.createCheckout(plan, currency);
    return { ok: true, provider: res.provider, url: res.url, simulated: res.simulated };
  } catch (e) {
    return { ok: false, provider: provider.name, error: e instanceof Error ? e.message : "checkout failed" };
  }
}

import { generateApiKey } from "@/lib/api/keys";
import { isAdminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { authorize } from "@/lib/authz";
import { brandingSchema, BRANDING_INVALID, parseKeyName } from "@/lib/validation/actions";

export async function generateKeyAction(name: string): Promise<{ key: string; prefix: string; persisted: boolean; error?: string }> {
  // API keys grant org wide API access, so creating one needs settings.manage.
  const authz = await authorize("settings.manage", { allowSignedOutDemo: true });
  if (!authz.allowed) return { key: "", prefix: "", persisted: false, error: authz.reason };
  const { key, prefix, hash } = generateApiKey();
  let persisted = false;
  if (authz.mode === "member" && isAdminConfigured()) {
    try {
      const org = authz.org;
      { const db = createAdminClient(); await db.from("api_keys").insert({ org_id: org.orgId, name: parseKeyName(name), prefix, key_hash: hash }); persisted = true; }
    } catch { /* non-fatal */ }
  }
  return { key, prefix, persisted };
}

export async function saveBrandingAction(brandName: string, brandAccent: string): Promise<{ ok: boolean; error?: string }> {
  const authz = await authorize("settings.manage", { allowSignedOutDemo: true });
  if (!authz.allowed) return { ok: false, error: authz.reason };
  const input = brandingSchema.safeParse({ brandName, brandAccent });
  if (!input.success) return { ok: false, error: BRANDING_INVALID };
  if (authz.mode === "member" && isAdminConfigured()) {
    try {
      const org = authz.org;
      { const db = createAdminClient(); await db.from("organizations").update({ brand_name: input.data.brandName, brand_accent: input.data.brandAccent }).eq("id", org.orgId); return { ok: true }; }
    } catch { /* non-fatal */ }
  }
  return { ok: false };
}
