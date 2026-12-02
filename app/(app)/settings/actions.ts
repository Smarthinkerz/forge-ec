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
import { authorize, DENY_SIGNED_OUT } from "@/lib/authz";
import type { SettingsErrorCode } from "@/lib/settings/errors";
import { brandingSchema, BRANDING_INVALID, BRANDING_SAVE_FAILED, KEY_SAVE_FAILED, parseKeyName } from "@/lib/validation/actions";

const denyCode = (reason: string): SettingsErrorCode => (reason === DENY_SIGNED_OUT ? "signedOut" : "role");

export async function generateKeyAction(name: string): Promise<{ key: string; prefix: string; persisted: boolean; error?: string; code?: SettingsErrorCode }> {
  // API keys grant org wide API access, so creating one needs settings.manage.
  const authz = await authorize("settings.manage", { allowSignedOutDemo: true });
  if (!authz.allowed) return { key: "", prefix: "", persisted: false, error: authz.reason, code: denyCode(authz.reason) };
  const { key, prefix, hash } = generateApiKey();
  if (authz.mode === "member" && isAdminConfigured()) {
    // A key that was not stored can never authenticate, so never hand it out.
    try {
      const db = createAdminClient();
      const { error } = await db.from("api_keys").insert({ org_id: authz.org.orgId, name: parseKeyName(name), prefix, key_hash: hash });
      if (error) return { key: "", prefix: "", persisted: false, error: KEY_SAVE_FAILED, code: "keySaveFailed" };
      return { key, prefix, persisted: true };
    } catch {
      return { key: "", prefix: "", persisted: false, error: KEY_SAVE_FAILED, code: "keySaveFailed" };
    }
  }
  return { key, prefix, persisted: false };
}

export async function saveBrandingAction(brandName: string, brandAccent: string): Promise<{ ok: boolean; error?: string; code?: SettingsErrorCode }> {
  const authz = await authorize("settings.manage", { allowSignedOutDemo: true });
  if (!authz.allowed) return { ok: false, error: authz.reason, code: denyCode(authz.reason) };
  const input = brandingSchema.safeParse({ brandName, brandAccent });
  if (!input.success) return { ok: false, error: BRANDING_INVALID, code: "brandingInvalid" };
  if (authz.mode === "member" && isAdminConfigured()) {
    try {
      const db = createAdminClient();
      const { error } = await db.from("organizations").update({ brand_name: input.data.brandName, brand_accent: input.data.brandAccent }).eq("id", authz.org.orgId);
      return error ? { ok: false, error: BRANDING_SAVE_FAILED, code: "brandingSaveFailed" } : { ok: true };
    } catch {
      return { ok: false, error: BRANDING_SAVE_FAILED, code: "brandingSaveFailed" };
    }
  }
  return { ok: false };
}
