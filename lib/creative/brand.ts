// Brand profile + guardrails. Guardrails strip banned words and enforce limits
// on generated copy so creatives stay on-brand and safe. Ads can be written in
// English, Arabic or Japanese, so the default list covers all three and the
// matcher works on any script (JavaScript's \b only knows ASCII letters).
import type { BrandProfile, CreativeCopy, GuardrailResult } from "@/lib/creative/types";

export const DEFAULT_BRAND: BrandProfile = {
  name: "Acme",
  primaryColor: "#0b0e14",
  accentColor: "#ff6b2c",
  tone: "premium, confident, concise",
  bannedWords: [
    // English
    "guaranteed", "miracle", "cheapest", "free money", "100% safe",
    // Arabic: guaranteed, miracle, cheapest, free money, 100% safe
    "مضمون", "مضمونة", "مضمونه", "معجزة", "معجزه", "الأرخص", "أرخص", "مال مجاني", "أموال مجانية", "آمن 100%", "آمن بنسبة 100%",
    // Japanese: miracle, cheapest, guaranteed results, 100% guaranteed, 100% safe
    "奇跡", "最安", "効果保証", "100%保証", "100%安全",
  ],
  maxHeadlineLen: 60,
};

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/**
 * Matcher for one banned word. Words are bounded by any letter or digit, in
 * any script. Japanese is written without spaces, so a word containing kanji
 * or kana matches anywhere in the text.
 */
export function bannedWordPattern(word: string): RegExp {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (CJK.test(word)) return new RegExp(escaped, "giu");
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, "giu");
}

function scrub(text: string, banned: string[]): { text: string; hits: string[] } {
  let out = text;
  const hits: string[] = [];
  for (const w of banned) {
    if (!w.trim()) continue;
    const re = bannedWordPattern(w);
    if (re.test(out)) {
      hits.push(w);
      re.lastIndex = 0;
      out = out.replace(re, "").replace(/\s{2,}/g, " ").trim();
    }
  }
  return { text: out, hits };
}

/** fallbackCta replaces a call to action that the scrub emptied; pass one in the ad language. */
export function applyGuardrails(copy: CreativeCopy, brand: BrandProfile, fallbackCta = "Shop now"): GuardrailResult {
  const violations: string[] = [];
  const h = scrub(copy.headline, brand.bannedWords);
  const b = scrub(copy.body, brand.bannedWords);
  const c = scrub(copy.cta, brand.bannedWords);
  violations.push(...[...h.hits, ...b.hits, ...c.hits].map((w) => `banned word removed: "${w}"`));

  let headline = h.text;
  const chars = Array.from(headline); // count code points so emoji are not split
  if (chars.length > brand.maxHeadlineLen) {
    headline = chars.slice(0, brand.maxHeadlineLen).join("").trim();
    violations.push(`headline truncated to ${brand.maxHeadlineLen} chars`);
  }
  return { copy: { headline, body: b.text, cta: c.text || fallbackCta }, violations };
}
