// AI-generated landing-page variants, scored with the creative performance model.
import { selectProvider } from "@/lib/ai/router";
import { predictPerformance } from "@/lib/creative/predict";
import { deriveCta } from "@/lib/creative/generate";
import { isAdLanguage, type AdLanguage, type PerformancePrediction } from "@/lib/creative/types";

export interface LandingVariant { headline: string; subhead: string; cta: string; bullets: string[]; prediction: PerformancePrediction; }
/**
 * sample: the keyless mock wrote the variants. They are placeholders with the
 * same text, so the screen shows no score and names no winner.
 */
export interface LandingResult { variants: LandingVariant[]; winnerIndex: number; sample: boolean; language: AdLanguage; }

// Angles that can be written from the product title and description alone.
// Social proof and urgency angles are left out: without real reviews, sales
// numbers or deadlines the model could only invent them.
export const ANGLES = ["benefit-led", "problem-solution", "use-case-led", "quality-and-detail-led"];
const LANGUAGE_NAME: Record<AdLanguage, string> = { en: "English", ar: "Arabic", ja: "Japanese" };
export const NO_INVENTED_CLAIMS =
  "Use only facts from the title and description. Do not invent reviews, ratings, testimonials, customer or sales numbers, statistics, awards, discounts, prices or deadlines.";

export async function generateLandingVariants(input: { productTitle: string; productDescription: string; language?: AdLanguage }, count = 2): Promise<LandingResult> {
  const language: AdLanguage = isAdLanguage(input.language) ? input.language : "en";
  const provider = selectProvider();
  const variants: LandingVariant[] = [];
  let sample = false;
  for (let i = 0; i < count; i++) {
    const angle = ANGLES[i % ANGLES.length];
    const res = await provider.complete({
      task: "product_optimization", json: true,
      system: `You write landing page hero copy. Write every field in ${LANGUAGE_NAME[language]}. ${NO_INVENTED_CLAIMS} Output strict JSON {title, description, bullets[]}.`,
      prompt: `ANGLE: ${angle}\nTITLE: ${input.productTitle}\nDESCRIPTION: ${input.productDescription}`,
      maxTokens: 400,
    });
    if (res.provider === "mock") sample = true;
    let raw: { title?: string; description?: string; bullets?: string[] } = {};
    try { raw = JSON.parse(res.text.match(/\{[\s\S]*\}/)?.[0] ?? "{}"); } catch { /* keep defaults */ }
    const headline = raw.title ?? input.productTitle;
    const subhead = raw.description ?? input.productDescription;
    const cta = deriveCta("landing", language);
    variants.push({ headline, subhead, cta, bullets: Array.isArray(raw.bullets) ? raw.bullets.filter((b): b is string => typeof b === "string").slice(0, 6) : [], prediction: predictPerformance({ headline, body: subhead, cta }) });
  }
  let winnerIndex = 0;
  variants.forEach((v, i) => { if (v.prediction.score > variants[winnerIndex].prediction.score) winnerIndex = i; });
  return { variants, winnerIndex, sample, language };
}
