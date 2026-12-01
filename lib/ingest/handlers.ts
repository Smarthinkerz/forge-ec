// Server-side event + store webhook intake.
//
// Both endpoints write with the service role, which bypasses RLS, so the
// caller must prove which organization it acts for. When the database is
// configured, a valid API key is required and the organization always comes
// from that key, never from the request body. Demo mode (no database) accepts
// the payload but persists nothing.
import { z } from "zod";

export interface IngestStore {
  insertAuditLog(row: { org_id: string; action: string; meta: Record<string, unknown> }): Promise<void>;
  insertTouchpoint(row: {
    org_id: string; conversion_id: string; channel: string;
    days_before: number; revenue: number; converted: boolean;
  }): Promise<void>;
  storeBelongsToOrg(storeId: string, orgId: string): Promise<boolean>;
  /** Update the product matching (org, store, external_id), or insert it. */
  upsertProduct(row: {
    org_id: string; store_id: string; external_id: string; title: string;
    price: number | null; currency: string; image_url: string | null; updated_at: string;
  }): Promise<void>;
}

export interface IngestContext {
  /** True when the database is configured (writes are real). */
  persist: boolean;
  /** Organization resolved from a valid API key, or null. */
  keyOrgId: string | null;
  store?: IngestStore;
}

export interface IngestResult { status: number; body: Record<string, unknown>; headers?: Record<string, string>; }

/** Thrown by an IngestStore when the database cannot complete a read or write. */
export class IngestUnavailableError extends Error {
  constructor() { super("ingest store unavailable"); this.name = "IngestUnavailableError"; }
}

/** Database trouble is reported as 503 with Retry-After so senders retry,
 *  instead of 200 (event silently lost) or 404 (sender gives up). */
const UNAVAILABLE: IngestResult = { status: 503, body: { error: "unavailable" }, headers: { "Retry-After": "30" } };

async function guarded(fn: () => Promise<IngestResult>): Promise<IngestResult> {
  try {
    return await fn();
  } catch {
    return UNAVAILABLE;
  }
}

export const trackSchema = z.object({
  org_id: z.string().uuid().optional(),
  event: z.string().min(1).max(64),
  value: z.number().optional(),
  currency: z.string().max(8).optional(),
  event_id: z.string().max(128).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
  // Attribution touchpoint (optional):
  conversion_id: z.string().uuid().optional(),
  channel: z.string().max(32).optional(),
  days_before: z.number().int().min(0).max(365).optional(),
  converted: z.boolean().optional(),
});

export const storeWebhookSchema = z.object({
  org_id: z.string().uuid().optional(),
  store_id: z.string().uuid(),
  product: z.object({
    external_id: z.string().min(1).max(256), title: z.string().min(1).max(512),
    price: z.number().optional(), currency: z.string().max(8).optional(), image_url: z.string().max(2048).optional(),
  }),
});

const DEMO = { status: 200, body: { ok: true, note: "demo mode, not persisted" } };

/** Shared auth step: resolve the acting org or return an error result. */
function resolveOrg(ctx: IngestContext, claimedOrgId: string | undefined): { orgId: string } | { error: IngestResult } {
  if (!ctx.keyOrgId) return { error: { status: 401, body: { error: "api key required" } } };
  if (claimedOrgId && claimedOrgId !== ctx.keyOrgId) {
    return { error: { status: 403, body: { error: "org_id does not match api key" } } };
  }
  return { orgId: ctx.keyOrgId };
}

export async function handleTrack(body: unknown, ctx: IngestContext): Promise<IngestResult> {
  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) return { status: 422, body: { error: "validation failed" } };
  if (!ctx.persist || !ctx.store) return DEMO;

  const p = parsed.data;
  const auth = resolveOrg(ctx, p.org_id);
  if ("error" in auth) return auth.error;
  const orgId = auth.orgId;
  const store = ctx.store;

  return guarded(async () => {
    // Caller meta first so it can never overwrite the trusted fields.
    await store.insertAuditLog({
      org_id: orgId, action: "track",
      meta: { ...p.meta, event: p.event, value: p.value, currency: p.currency, event_id: p.event_id },
    });
    if (p.conversion_id && p.channel) {
      await store.insertTouchpoint({
        org_id: orgId, conversion_id: p.conversion_id, channel: p.channel,
        days_before: p.days_before ?? 0, revenue: p.value ?? 0, converted: p.converted ?? true,
      });
    }
    return { status: 200, body: { ok: true } };
  });
}

export async function handleStoreWebhook(body: unknown, ctx: IngestContext): Promise<IngestResult> {
  const parsed = storeWebhookSchema.safeParse(body);
  if (!parsed.success) return { status: 422, body: { error: "validation failed" } };
  if (!ctx.persist || !ctx.store) return DEMO;

  const { org_id, store_id, product } = parsed.data;
  const auth = resolveOrg(ctx, org_id);
  if ("error" in auth) return auth.error;
  const orgId = auth.orgId;
  const store = ctx.store;

  return guarded(async () => {
    if (!(await store.storeBelongsToOrg(store_id, orgId))) {
      return { status: 404, body: { error: "store not found" } };
    }
    await store.upsertProduct({
      org_id: orgId, store_id, external_id: product.external_id, title: product.title,
      price: product.price ?? null, currency: product.currency ?? "USD", image_url: product.image_url ?? null,
      updated_at: new Date().toISOString(),
    });
    return { status: 200, body: { ok: true } };
  });
}
