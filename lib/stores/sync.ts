// lib/stores/sync.ts
import { z } from "zod";
import { selectProvider } from "@/lib/ai/router";
import { noInventedClaims } from "@/lib/ai/honesty";
import { getAdapter } from "@/lib/stores/registry";
import type { Platform, StoreCredentials, AdapterProduct } from "@/lib/stores/types";
import { MAX_CATALOG_PRODUCTS } from "@/lib/stores/types";
import type { Locale } from "@/lib/i18n";

const LANGUAGE_NAME: Record<Locale, string> = { en: "English", ar: "Arabic", ja: "Japanese" };

const DESCRIPTION_MAX = 1000;

export interface SyncResult {
  store: { name: string; domain: string; currency: string };
  products: AdapterProduct[];
  syncedAt: string;
}

/** Pull catalog through the resolved adapter (live or sandbox). */
export async function syncProducts(platform: Platform, creds: StoreCredentials = {}, limit = MAX_CATALOG_PRODUCTS): Promise<SyncResult> {
  const adapter = getAdapter(platform, creds);
  const [info, products] = await Promise.all([adapter.getStoreInfo(creds), adapter.listProducts(creds, limit)]);
  return {
    store: { name: info.name, domain: info.domain, currency: info.currency },
    // Long descriptions are clipped: the whole list goes to the browser.
    products: products.map((p) => (p.description.length > DESCRIPTION_MAX ? { ...p, description: p.description.slice(0, DESCRIPTION_MAX) } : p)),
    syncedAt: new Date().toISOString(),
  };
}

const optimizedSchema = z.object({
  title: z.string(),
  description: z.string(),
  bullets: z.array(z.string()).default([]),
});
/** sample: written by the keyless mock provider (placeholder, not a rewrite). */
export type OptimizedCopy = z.infer<typeof optimizedSchema> & { sample: boolean };

const CHANNEL_GUIDANCE: Record<string, string> = {
  google: "Google Shopping/Search: front-load the most-searched product keywords; concise, factual.",
  meta: "Meta feed: benefit-led, lifestyle tone, emotionally resonant hook.",
  tiktok: "TikTok: punchy, native, trend-aware, casual voice.",
  pinterest: "Pinterest: aspirational, descriptive, keyword-rich for discovery.",
  amazon: "Amazon: keyword-dense title, spec-forward bullets, conversion-focused.",
};

/** Rewrite a product's copy for a specific ad channel using the AI layer. */
/** Rewrite instructions, with the copy written in the viewer's language. */
export function optimizeSystem(language: Locale = "en"): string {
  const lang = LANGUAGE_NAME[language] ?? LANGUAGE_NAME.en;
  return `You optimize e-commerce product copy per advertising channel. Write the title, description and bullets in ${lang}. ${noInventedClaims("the title, description and price")} Output strict JSON {title, description, bullets[]}.`;
}

export async function optimizeForChannel(product: AdapterProduct, channel: string, language: Locale = "en"): Promise<OptimizedCopy> {
  const provider = selectProvider();
  const res = await provider.complete({
    task: "product_optimization",
    json: true,
    system: optimizeSystem(language),
    prompt: `CHANNEL: ${channel}\nGUIDANCE: ${CHANNEL_GUIDANCE[channel] ?? "General best practices."}\nTITLE: ${product.title}\nDESCRIPTION: ${product.description}\nPRICE: ${product.price} ${product.currency}`,
    maxTokens: 500,
  });
  const match = res.text.match(/\{[\s\S]*\}/);
  const parsed = optimizedSchema.parse(JSON.parse(match ? match[0] : res.text));
  return { ...parsed, sample: res.provider === "mock" };
}
