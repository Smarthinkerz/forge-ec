// Pre-launch performance estimate. Deterministic rule of thumb over copy quality
// signals, returning an explainable score + estimated CTR. Screens label it as an
// estimate, not a forecast. (A real model can
// replace the scorer later; the contract stays.)
import type { CreativeCopy, PerformancePrediction } from "@/lib/creative/types";

const URGENCY = ["now", "today", "limited", "ends", "last", "only", "hurry"];
const BENEFIT = ["save", "free shipping", "new", "best", "premium", "proven", "results", "fast"];

export const FACTOR_TEXT: Record<string, string> = {
  headlineGood: "Headline length is in the range that tends to get more clicks.",
  headlineOutside: "Headline length is outside the ideal 15 to 50 characters.",
  ctaClear: "Clear, concise call to action.",
  ctaWeak: "Weak or missing call to action.",
  number: "Contains a number or price, which is more concrete than vague claims.",
  urgency: "Uses an urgency or scarcity cue.",
  benefit: "Leads with a tangible benefit.",
  bodyLong: "Body copy is long for an ad unit.",
};

export function predictPerformance(copy: CreativeCopy): PerformancePrediction {
  const factors: string[] = [];
  let score = 40;
  const hl = copy.headline.trim();
  const text = `${copy.headline} ${copy.body}`.toLowerCase();

  if (hl.length >= 15 && hl.length <= 50) { score += 15; factors.push("headlineGood"); }
  else { score -= 8; factors.push("headlineOutside"); }

  if (copy.cta && copy.cta.length <= 18) { score += 10; factors.push("ctaClear"); }
  else { factors.push("ctaWeak"); }

  if (/\d/.test(text)) { score += 8; factors.push("number"); }
  if (URGENCY.some((w) => text.includes(w))) { score += 9; factors.push("urgency"); }
  if (BENEFIT.some((w) => text.includes(w))) { score += 9; factors.push("benefit"); }
  if (copy.body.length > 180) { score -= 6; factors.push("bodyLong"); }

  score = Math.max(1, Math.min(99, score));
  const predictedCtr = Math.round((0.006 + (score / 100) * 0.03) * 10000) / 10000; // 0.6% to 3.6%
  return { score, predictedCtr, reasoning: factors.map((f) => FACTOR_TEXT[f]), factors };
}
