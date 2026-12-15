// API key generation + verification. The raw key is shown once; only its
// SHA-256 hash is stored. Verification hashes the presented key and looks it up.
import crypto from "crypto";
import { isAdminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/observability/logger";

export interface GeneratedKey { key: string; prefix: string; hash: string; }

export function generateApiKey(): GeneratedKey {
  const secret = crypto.randomBytes(24).toString("base64url");
  const key = `fec_live_${secret}`;
  const prefix = key.slice(0, 12);
  const hash = hashKey(key);
  return { key, prefix, hash };
}

export function hashKey(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}

export function extractKey(req: Request): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7).trim();
  return req.headers.get("x-api-key");
}

/** The key could not be looked up (a database outage), which is not the same as an invalid key. */
export class KeyCheckUnavailableError extends Error {
  constructor() { super("API key check unavailable"); this.name = "KeyCheckUnavailableError"; }
}

/** Returns the org_id for a valid key, or null. Demo mode (no admin) → null. Throws during an outage. */
export async function verifyApiKey(req: Request): Promise<string | null> {
  const key = extractKey(req);
  if (!key || !isAdminConfigured()) return null;
  let reply: { data: unknown; error: { message?: string } | null };
  try {
    reply = await createAdminClient().from("api_keys").select("org_id").eq("key_hash", hashKey(key)).maybeSingle();
  } catch (e) {
    reply = { data: null, error: { message: e instanceof Error ? e.message : "unknown" } };
  }
  if (reply.error) {
    log("error", "api.key_check_failed", { error: reply.error.message ?? "unknown" });
    throw new KeyCheckUnavailableError();
  }
  return (reply.data as { org_id: string } | null)?.org_id ?? null;
}
