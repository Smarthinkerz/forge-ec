// app/(app)/stores/actions.ts
"use server";

import { syncProducts, optimizeForChannel } from "@/lib/stores/sync";
import { runSiteAudit, type SiteAudit } from "@/lib/stores/audit";
import { getAdapter } from "@/lib/stores/registry";
import { encryptJSON, decryptJSON, credentialsEncryptionAvailable } from "@/lib/stores/crypto";
import type { Platform, AdapterProduct, StoreCredentials } from "@/lib/stores/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { authorize, DENY_SIGNED_OUT } from "@/lib/authz";
import { withAiBudget } from "@/lib/ai/budget";
import { parseOptimizeInput, parseStoreConnect, isStoreId, STORE_ID_INVALID } from "@/lib/validation/actions";
import { createClient } from "@/lib/supabase/server";
import { saveConnectedStore, replaceCatalog, removeStore } from "@/lib/stores/persist";
import { storeFail, type StoreFailure } from "@/lib/stores/errors";
import { allowLiveSync, STORE_RATE_LIMITED } from "@/lib/stores/limits";
import { cookies } from "next/headers";
import { isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

/** The viewer's interface language, so the AI audit is written in it. */
async function viewerLocale(): Promise<Locale> {
  try {
    const lc = (await cookies()).get("locale")?.value;
    return isLocale(lc) ? lc : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

/** Map an authorization denial to its code. */
function authzFail(reason: string): StoreFailure {
  return storeFail(reason === DENY_SIGNED_OUT ? "signedOut" : "role", reason);
}

const STORE_SYNC_SAVE_FAILED = "The catalog was fetched but could not be saved. Your previous catalog is unchanged. Please try again.";

export interface ConnectResult {
  store: { name: string; domain: string; currency: string };
  products: AdapterProduct[];
  audit: SiteAudit;
  persisted: boolean;
  credentialsSaved: boolean;
  mode: "live" | "sandbox";
}
export type ConnectOutcome = { ok: true; result: ConnectResult } | StoreFailure;

export interface SavedStore {
  id: string;
  platform: Platform;
  name: string;
  domain: string;
  status: string;
  hasCredentials: boolean;
  lastSyncedAt: string | null;
}

const FALLBACK_AUDIT: SiteAudit = {
  score: 0,
  summary: "Catalog synced. The audit could not run this time.",
  findings: [],
  source: "none",
};

async function persistCatalog(
  orgId: string,
  platform: Platform,
  store: ConnectResult["store"],
  products: AdapterProduct[],
  creds: StoreCredentials | null,
): Promise<{ persisted: boolean; credentialsSaved: boolean }> {
  try {
    const credentialsEnc = creds && credentialsEncryptionAvailable() ? encryptJSON(creds) : null;
    const saved = await saveConnectedStore(await createClient(), orgId, platform, store, products, credentialsEnc);
    return { persisted: saved, credentialsSaved: saved && Boolean(credentialsEnc) };
  } catch {
    return { persisted: false, credentialsSaved: false };
  }
}

/** Connect a store. mode "live" uses the supplied credentials and real APIs;
 *  mode "sandbox" ignores them and runs the demo adapter. */
export async function connectStore(
  platformIn: Platform,
  credsInput: StoreCredentials,
  optsIn: { mode: "live" | "sandbox"; save?: boolean } = { mode: "sandbox" },
): Promise<ConnectOutcome> {
  // Server actions are public endpoints: check the platform and keep only the
  // credential fields that platform uses before anything reaches an adapter.
  const parsed = parseStoreConnect(platformIn, credsInput, optsIn);
  if (!parsed.ok) return storeFail("invalid", parsed.error);
  const platform: Platform = parsed.platform;
  const opts = { mode: parsed.mode, save: parsed.save };
  const live = opts.mode === "live";
  const creds: StoreCredentials = live ? parsed.creds : {};

  // Live connections fetch from a caller supplied store URL with caller
  // credentials, so they need a member with store.connect. The sandbox demo
  // is open to everyone but only persists for members with that permission.
  let authz = await authorize("store.connect");
  if (!authz.allowed) {
    if (live) return authzFail(authz.reason);
    authz = { allowed: true, mode: "demo" };
  }

  // Guard: in live mode the resolved adapter must actually be the configured real one.
  if (live) {
    const adapter = getAdapter(platform, creds);
    if (!adapter.isConfigured(creds)) {
      return storeFail("credentialsMissing", "Please fill in all required credential fields.");
    }
    // Each live connect fetches the full catalog from a caller supplied store,
    // so it is capped per organization (or per address in an open demo).
    if (!(await allowLiveSync(authz.mode === "member" ? authz.org.orgId : null))) {
      return storeFail("rateLimited", STORE_RATE_LIMITED);
    }
  }

  let synced;
  try {
    synced = await syncProducts(platform, creds);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Connection failed.";
    return storeFail("connectionFailed", msg.slice(0, 300));
  }

  const language = await viewerLocale();
  const audit = await withAiBudget(() => runSiteAudit(synced.store.domain, "", language)).catch(() => FALLBACK_AUDIT);

  let persisted = false;
  let credentialsSaved = false;
  if (authz.mode === "member") {
    const r = await persistCatalog(authz.org.orgId, platform, synced.store, synced.products, live && opts.save ? creds : null);
    persisted = r.persisted;
    credentialsSaved = r.credentialsSaved;
  }

  return { ok: true, result: { store: synced.store, products: synced.products, audit, persisted, credentialsSaved, mode: opts.mode } };
}

/** List stores already saved for the current org. Signed out visitors and
 *  demo mode get an empty list; a database failure throws so the screen can
 *  say the list could not be loaded instead of showing it as empty. */
export async function listSavedStores(): Promise<SavedStore[]> {
  if (!isSupabaseConfigured()) return [];
  const authz = await authorize("analytics.view");
  if (!authz.allowed || authz.mode !== "member") return [];
  const org = authz.org;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("stores")
      .select("id, platform, name, domain, status, credentials_enc, last_synced_at")
      .eq("org_id", org.orgId)
      .order("last_synced_at", { ascending: false });
    if (error) throw new Error("Could not load connected stores.");
    return ((data ?? []) as StoreRow[]).map((s) => ({
      id: s.id, platform: s.platform, name: s.name, domain: s.domain, status: s.status,
      hasCredentials: Boolean(s.credentials_enc), lastSyncedAt: s.last_synced_at ?? null,
    }));
  } catch {
    throw new Error("Could not load connected stores.");
  }
}

interface StoreRow {
  id: string; platform: Platform; name: string; domain: string; status: string;
  credentials_enc: string | null; last_synced_at: string | null;
}

/** Re-pull the catalog for a saved store using its stored (encrypted) credentials. */
export async function resyncStore(storeId: string): Promise<ConnectOutcome> {
  if (!isSupabaseConfigured()) return storeFail("databaseOff", "Database not connected.");
  if (!isStoreId(storeId)) return storeFail("notFound", STORE_ID_INVALID);
  const authz = await authorize("store.connect");
  if (!authz.allowed) return authzFail(authz.reason);
  if (authz.mode !== "member") return storeFail("signedOut", "Not signed in.");
  const org = authz.org;

  let platform: Platform;
  let creds: StoreCredentials | null;
  try {
    const supabase = await createClient();
    const { data: s, error } = await supabase
      .from("stores").select("platform, credentials_enc").eq("id", storeId).eq("org_id", org.orgId).maybeSingle();
    if (error) return storeFail("loadFailed", "Could not load store.");
    if (!s) return storeFail("notFound", "Store not found.");
    const row = s as Pick<StoreRow, "platform" | "credentials_enc">;
    platform = row.platform;
    creds = decryptJSON<StoreCredentials>(row.credentials_enc);
  } catch {
    return storeFail("loadFailed", "Could not load store.");
  }
  if (!creds) return storeFail("noCredentials", "No saved credentials (or encryption key changed). Reconnect to re-enable sync.");
  if (!(await allowLiveSync(org.orgId))) return storeFail("rateLimited", STORE_RATE_LIMITED);

  let synced;
  try {
    synced = await syncProducts(platform, creds);
  } catch (e) {
    return storeFail("syncFailed", (e instanceof Error ? e.message : "Sync failed.").slice(0, 300));
  }

  let saved = false;
  try {
    saved = await replaceCatalog(await createClient(), org.orgId, storeId, synced.products);
  } catch {
    saved = false;
  }
  // The catalog was fetched but not stored; the previous catalog is kept.
  if (!saved) return storeFail("syncSaveFailed", STORE_SYNC_SAVE_FAILED);

  const language = await viewerLocale();
  const audit = await withAiBudget(() => runSiteAudit(synced.store.domain, "", language)).catch(() => FALLBACK_AUDIT);
  return { ok: true, result: { store: synced.store, products: synced.products, audit, persisted: true, credentialsSaved: true, mode: "live" } };
}

/** Remove a saved store and its products. */
export async function deleteStore(storeId: string): Promise<{ ok: true } | { ok: false; error?: string; code?: StoreFailure["code"] }> {
  if (!isSupabaseConfigured()) return { ok: false };
  if (!isStoreId(storeId)) return storeFail("notFound", STORE_ID_INVALID);
  const authz = await authorize("store.connect");
  if (!authz.allowed) return authzFail(authz.reason);
  if (authz.mode !== "member") return { ok: false };
  const org = authz.org;
  try {
    if (await removeStore(await createClient(), org.orgId, storeId)) return { ok: true };
  } catch {
    // reported below
  }
  // No message: the screen shows its translated "action failed" alert.
  return { ok: false };
}

export async function optimizeProduct(productIn: unknown, channelIn: unknown) {
  // Only the fields the prompt uses are passed on; everything else is dropped.
  const parsed = parseOptimizeInput(productIn, channelIn);
  if (!parsed.ok) throw new Error(parsed.error);
  const { product, channel } = parsed;
  return withAiBudget(() => optimizeForChannel(product, channel));
}
