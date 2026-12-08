// Orchestrates a creative: AI copy → brand guardrails → banner (SVG sandbox, or
// real image provider if configured) → performance prediction.
import { selectProvider } from "@/lib/ai/router";
import { noInventedClaims } from "@/lib/ai/honesty";
import { applyGuardrails, DEFAULT_BRAND } from "@/lib/creative/brand";
import { bannerSVG } from "@/lib/creative/svg";
import { predictPerformance } from "@/lib/creative/predict";
import { getImageProvider } from "@/lib/creative/providers/image";
import type { AdLanguage, BrandProfile, Creative, CreativeCopy, CreativeFormat, PerformancePrediction } from "@/lib/creative/types";

type CtaKind = "buy" | "look" | "shop";
const CTA: Record<AdLanguage, Record<CtaKind, string>> = {
  en: { buy: "Buy now", look: "Get the look", shop: "Shop now" },
  ar: { buy: "اشترِ الآن", look: "احصل على الإطلالة", shop: "تسوّق الآن" },
  ja: { buy: "今すぐ購入", look: "このスタイルを見る", shop: "今すぐショッピング" },
};
const LANGUAGE_NAME: Record<AdLanguage, string> = { en: "English", ar: "Arabic", ja: "Japanese" };

/** Call to action for the channel, in the ad language. */
export function deriveCta(channel: string, language: AdLanguage = "en"): string {
  const kind: CtaKind = channel === "amazon" ? "buy" : channel === "pinterest" ? "look" : "shop";
  return (CTA[language] ?? CTA.en)[kind];
}

export interface GenerateInput {
  productTitle: string; productDescription: string; price?: string;
  channel: string; format: CreativeFormat; brand?: BrandProfile;
  /** Language to write the ad in. Defaults to English. */
  language?: AdLanguage;
}

export async function generateCreative(input: GenerateInput): Promise<Creative & { prediction: PerformancePrediction }> {
  const brand = input.brand ?? DEFAULT_BRAND;
  const language: AdLanguage = input.language && input.language in CTA ? input.language : "en";
  const provider = selectProvider();
  const res = await provider.complete({
    task: "product_optimization",
    json: true,
    system: `You write ad creative copy in a ${brand.tone} tone. Write every field in ${LANGUAGE_NAME[language]}. ${noInventedClaims(input.price ? "the title, description and price" : "the title and description")} Output strict JSON {title, description, bullets[]}.`,
    prompt: `CHANNEL: ${input.channel}\nFORMAT: ${input.format}\nTITLE: ${input.productTitle}\nDESCRIPTION: ${input.productDescription}${input.price ? `\nPRICE: ${input.price}` : ""}`,
    maxTokens: 400,
  });
  let raw: { title?: string; description?: string };
  try { raw = JSON.parse(res.text.match(/\{[\s\S]*\}/)?.[0] ?? "{}"); } catch { raw = {}; }

  const rawCopy: CreativeCopy = {
    headline: raw.title ?? input.productTitle,
    body: raw.description ?? input.productDescription,
    cta: deriveCta(input.channel, language),
  };
  const { copy } = applyGuardrails(rawCopy, brand, rawCopy.cta);

  const creative: Creative & { prediction: PerformancePrediction } = {
    id: `cr-${Math.random().toString(36).slice(2, 9)}`,
    format: input.format,
    channel: input.channel,
    productTitle: input.productTitle,
    copy,
    provider: provider.name,
    language,
    prediction: predictPerformance(copy),
  };

  const img = getImageProvider();
  if (img) {
    try {
      const { assetUrl } = await img.generate(`${copy.headline}: ${input.productTitle}, ${brand.tone}`);
      creative.assetUrl = assetUrl;
      creative.provider = img.name;
    } catch {
      creative.previewSvg = bannerSVG({ brand, copy, productTitle: input.productTitle, price: input.price, rtl: language === "ar" });
    }
  } else {
    creative.previewSvg = bannerSVG({ brand, copy, productTitle: input.productTitle, price: input.price, rtl: language === "ar" });
  }
  return creative;
}
