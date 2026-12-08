// Creative Studio domain types.
export type CreativeFormat = "static" | "carousel" | "video" | "ugc";
/** Languages an ad can be written in. */
export type AdLanguage = "en" | "ar" | "ja";
export const AD_LANGUAGES = ["en", "ar", "ja"] as const;
/** Each language named in itself, for language pickers. */
export const AD_LANGUAGE_LABEL: Record<AdLanguage, string> = { en: "English", ar: "العربية", ja: "日本語" };
export function isAdLanguage(v: unknown): v is AdLanguage {
  return typeof v === "string" && (AD_LANGUAGES as readonly string[]).includes(v);
}

export interface BrandProfile {
  name: string;
  primaryColor: string;   // hex
  accentColor: string;    // hex
  tone: string;           // e.g. "premium, confident"
  bannedWords: string[];  // never appear in copy
  maxHeadlineLen: number;
}

export interface CreativeCopy {
  headline: string;
  body: string;
  cta: string;
}

export interface Creative {
  id: string;
  format: CreativeFormat;
  channel: string;
  productTitle: string;
  copy: CreativeCopy;
  /** Inline SVG markup for the rendered banner (sandbox) or a hosted asset URL. */
  previewSvg?: string;
  assetUrl?: string;
  provider: string;
  /** Language the ad copy was requested in (en, ar or ja). */
  language?: AdLanguage;
}

export interface GuardrailResult {
  copy: CreativeCopy;
  violations: string[];
}

export interface PerformancePrediction {
  score: number;        // 0–100 predicted strength
  predictedCtr: number; // decimal, e.g. 0.021
  reasoning: string[];  // explainable factors (English)
  factors?: string[];   // factor codes, translated on screen as creative.factor.<code>
}

export interface ABVariant { id: string; label: string; copy: CreativeCopy; prediction: PerformancePrediction; }
export interface ABResult {
  /** Always true: the numbers are forecast from predicted scores, not measured. */
  simulated: true;
  variants: { id: string; label: string; impressions: number; clicks: number; conversions: number; ctr: number; cvr: number }[];
  winnerId: string;
  liftPct: number;       // winner vs runner-up conversion-rate lift
  confidence: "high" | "medium" | "low";
  /** i18n key of the next step; both ask for a live test before any budget move. */
  recommendationKey: "creative.abRecScale" | "creative.abRecNoise";
}
