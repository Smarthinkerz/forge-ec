// Input validation for server actions. Server actions are public POST
// endpoints, so their arguments are untrusted even when the UI only sends
// well formed values.
import { z } from "zod";
import type { CampaignDraft } from "@/lib/channels/types";

const clipped = (max: number) => z.string().transform((s) => s.trim().slice(0, max));

export const MAX_DAILY_BUDGET = 1_000_000;

export const campaignDraftSchema = z.object({
  name: clipped(120).refine((s) => s.length > 0, "Campaign name is required."),
  channel: z.enum(["google", "meta", "tiktok", "pinterest", "amazon"]),
  objective: z.enum(["conversions", "traffic", "awareness", "catalog_sales"]),
  budgetDaily: z.number().finite().positive().max(MAX_DAILY_BUDGET),
  currency: z.string().regex(/^[A-Z]{3}$/, "Currency must be a three letter ISO code."),
  audience: clipped(500),
});

export function parseCampaignDraft(input: unknown): { ok: true; draft: CampaignDraft } | { ok: false; error: string } {
  const r = campaignDraftSchema.safeParse(input);
  if (!r.success) return { ok: false, error: "Please check the campaign details and try again." };
  return { ok: true, draft: r.data };
}

export const brandingSchema = z.object({
  brandName: clipped(80).refine((s) => s.length > 0, "Brand name is required."),
  brandAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Accent must be a hex color like #ff6b2c."),
});

export const BRANDING_INVALID = "Please enter a brand name and pick an accent color.";

export function parseKeyName(input: unknown): string {
  const name = typeof input === "string" ? input.trim().slice(0, 80) : "";
  return name || "API key";
}
