// Input validation for server actions. Server actions are public POST
// endpoints, so their arguments are untrusted even when the UI only sends
// well formed values.
import { z } from "zod";
import type { CampaignDraft } from "@/lib/channels/types";
import { AD_LANGUAGES } from "@/lib/creative/types";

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
export const BRANDING_SAVE_FAILED = "We could not save your branding. Please try again.";
export const KEY_SAVE_FAILED = "We could not create the API key. Please try again.";

export function parseKeyName(input: unknown): string {
  const name = typeof input === "string" ? input.trim().slice(0, 80) : "";
  return name || "API key";
}

// Creative generation. The brand profile is never taken from the caller: the
// UI does not send one and its colors end up inside rendered SVG markup.
export const CREATIVE_CHANNELS = ["meta", "google", "tiktok", "pinterest", "amazon"] as const;
export const CREATIVE_FORMATS = ["static", "carousel", "video", "ugc"] as const;

export const creativeInputSchema = z.object({
  productTitle: clipped(200).refine((s) => s.length > 0, "Product title is required."),
  productDescription: clipped(2000),
  price: clipped(32).optional(),
  channel: z.enum(CREATIVE_CHANNELS),
  format: z.enum(CREATIVE_FORMATS),
  language: z.enum(AD_LANGUAGES).default("en"),
});

export type CreativeInput = z.infer<typeof creativeInputSchema>;
export const CREATIVE_INVALID = "Please pick a product, channel and format and try again.";

export function parseCreativeInput(input: unknown): { ok: true; input: CreativeInput } | { ok: false; error: string } {
  const r = creativeInputSchema.safeParse(input);
  return r.success ? { ok: true, input: r.data } : { ok: false, error: CREATIVE_INVALID };
}

// Lifecycle flow simulation.
export const FLOW_IDS = ["welcome", "abandoned_cart", "post_purchase", "winback"] as const;
export const MESSAGING_PROVIDER_IDS = ["klaviyo", "mailchimp", "twilio", "mock"] as const;
export const FLOW_INVALID = "Please pick a flow and a messaging provider and try again.";

export const flowSimSchema = z.object({
  flowId: z.enum(FLOW_IDS),
  provider: z.enum(MESSAGING_PROVIDER_IDS),
});

export function parseFlowSim(flowId: unknown, provider: unknown) {
  const r = flowSimSchema.safeParse({ flowId, provider });
  return r.success ? ({ ok: true, ...r.data } as const) : ({ ok: false, error: FLOW_INVALID } as const);
}

// Campaign drafting and product copy optimization: both feed an AI prompt, so
// every field is an enum, a finite number or clipped text.
export const AI_INPUT_INVALID = "Please check your input and try again.";

export const draftInputSchema = z.object({
  text: clipped(2000).refine((s) => s.length > 0, "Brief is required."),
  channel: z.enum(CREATIVE_CHANNELS),
});

export function parseDraftInput(text: unknown, channel: unknown) {
  const r = draftInputSchema.safeParse({ text, channel });
  return r.success ? ({ ok: true, ...r.data } as const) : ({ ok: false, error: AI_INPUT_INVALID } as const);
}

export const optimizeInputSchema = z.object({
  product: z.object({
    externalId: clipped(200).catch(""),
    title: clipped(200).refine((s) => s.length > 0, "Product title is required."),
    description: clipped(2000).catch(""),
    price: z.number().finite().min(0).max(100_000_000).catch(0),
    currency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((s) => s.toUpperCase()).catch("USD"),
  }),
  channel: z.enum(CREATIVE_CHANNELS),
});

export function parseOptimizeInput(product: unknown, channel: unknown) {
  const r = optimizeInputSchema.safeParse({ product, channel });
  return r.success ? ({ ok: true, ...r.data } as const) : ({ ok: false, error: AI_INPUT_INVALID } as const);
}

// Store actions. Platform must be a listed one, only the credential fields
// of that platform are kept (strings, clipped), and store ids must be UUIDs.
export const STORE_PLATFORMS = ["shopify", "woocommerce", "bigcommerce", "magento", "custom"] as const;
export const STORE_CREDENTIAL_KEYS: Record<(typeof STORE_PLATFORMS)[number], readonly string[]> = {
  shopify: ["shop", "accessToken"],
  woocommerce: ["siteUrl", "consumerKey", "consumerSecret"],
  bigcommerce: ["storeHash", "accessToken"],
  magento: ["baseUrl", "accessToken"],
  custom: [],
};
export const MAX_CREDENTIAL_LENGTH = 512;
export const STORE_INVALID = "Please pick a platform and check the credential fields.";
export const STORE_ID_INVALID = "Store not found.";

export function parseStoreConnect(
  platformIn: unknown,
  credsIn: unknown,
  optsIn: unknown,
):
  | { ok: true; platform: (typeof STORE_PLATFORMS)[number]; creds: Record<string, string>; mode: "live" | "sandbox"; save: boolean }
  | { ok: false; error: string } {
  const p = z.enum(STORE_PLATFORMS).safeParse(platformIn);
  if (!p.success) return { ok: false, error: STORE_INVALID };
  const platform = p.data;
  const creds: Record<string, string> = {};
  if (credsIn !== undefined && credsIn !== null) {
    if (typeof credsIn !== "object" || Array.isArray(credsIn)) return { ok: false, error: STORE_INVALID };
    const src = credsIn as Record<string, unknown>;
    for (const key of STORE_CREDENTIAL_KEYS[platform]) {
      if (!Object.prototype.hasOwnProperty.call(src, key)) continue;
      const v = src[key];
      if (v === undefined || v === null) continue;
      if (typeof v !== "string" || v.length > MAX_CREDENTIAL_LENGTH) return { ok: false, error: STORE_INVALID };
      const t = v.trim();
      if (t) creds[key] = t;
    }
  }
  const o = optsIn && typeof optsIn === "object" ? (optsIn as Record<string, unknown>) : {};
  const mode = o.mode === "live" ? "live" : "sandbox";
  return { ok: true, platform, creds, mode, save: o.save === true };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isStoreId(input: unknown): input is string {
  return typeof input === "string" && UUID.test(input);
}
