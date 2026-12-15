// Shared API plumbing: rate limit + optional API-key auth + JSON helpers.
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/security/ratelimit";
import { verifyApiKey } from "@/lib/api/keys";
import { isAdminConfigured } from "@/lib/supabase/admin";
import type { Paging } from "@/lib/api/paging";
import { log } from "@/lib/observability/logger";
import { clientIpFromHeaders } from "@/lib/security/client-ip";

export function clientKey(req: Request): string {
  return clientIpFromHeaders(req.headers);
}

export interface ApiContext { orgId: string | null; demo: boolean; }

export interface GateOptions {
  /** When the database is configured, reject requests without a valid API key. */
  requireKey?: boolean;
}

/**
 * Gate a request: rate limit, then resolve the API key. Without a database the
 * API is an open sandbox that serves sample data. With a database, routes that
 * pass requireKey answer 401 unless the caller sends a valid key, so a live
 * deployment never serves sample data as if it were real.
 */
export async function gate(req: Request, limit = 60, opts: GateOptions = {}): Promise<{ error?: NextResponse; ctx?: ApiContext }> {
  const rl = rateLimit(`api:${clientKey(req)}`, limit);
  if (!rl.allowed) {
    return { error: NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(Math.ceil(rl.resetMs / 1000)) } }) };
  }
  let orgId: string | null;
  try {
    orgId = await verifyApiKey(req);
  } catch {
    // 503 tells the caller to retry. A 401 would look like a revoked key and
    // make stores and trackers drop events during a short outage.
    return { error: NextResponse.json({ error: "unavailable", message: "The API key could not be checked. Please try again shortly." }, { status: 503, headers: { "Retry-After": "30" } }) };
  }
  log("info", "api.request", { path: new URL(req.url).pathname, authed: Boolean(orgId) });
  if (opts.requireKey && !orgId && isAdminConfigured()) {
    return { error: NextResponse.json({ error: "unauthorized", message: "A valid API key is required. Create one in Settings, API." }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } }) };
  }
  return { ctx: { orgId, demo: orgId === null } };
}

export function ok(data: unknown, demo: boolean, extra: { paging?: Paging } = {}) {
  return NextResponse.json({ data, ...extra, ...(demo ? { note: "demo mode: sample data (no API key or database)" } : {}) });
}
