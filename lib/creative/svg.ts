// Renders a branded SVG ad banner (sandbox creative — real, viewable, no API).
import type { BrandProfile, CreativeCopy } from "@/lib/creative/types";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
/** Only plain hex colors reach SVG attributes; anything else falls back. */
export function safeColor(c: unknown, fallback = "#111827"): string {
  return typeof c === "string" && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : fallback;
}
/**
 * Splits text into lines of at most max characters. A word longer than a line
 * (Japanese has no spaces between words) is cut into pieces.
 */
export function wrap(text: string, max: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean).flatMap((w) => {
    const chars = Array.from(w);
    if (chars.length <= max) return [w];
    const parts: string[] = [];
    for (let i = 0; i < chars.length; i += max) parts.push(chars.slice(i, i + max).join(""));
    return parts;
  });
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max) { if (cur) lines.push(cur); cur = w; }
    else cur = (cur + " " + w).trim();
    if (lines.length >= maxLines) break;
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.slice(0, maxLines);
}

/**
 * Accessible name of the banner: the same words the image shows, so screen
 * reader users hear the ad (an SVG with role img and no title has no name).
 */
export function bannerLabel(copy: CreativeCopy, productTitle: string, price?: string): string {
  return [copy.headline, [productTitle, price].filter(Boolean).join(" "), copy.cta]
    .map((part) => part.trim()).filter(Boolean).join(". ");
}

export function bannerSVG(opts: {
  brand: BrandProfile; copy: CreativeCopy; productTitle: string; price?: string; w?: number; h?: number;
  /** Right to left layout for Arabic copy. */
  rtl?: boolean;
}): string {
  const { copy, productTitle, price } = opts;
  const brand = { ...opts.brand, primaryColor: safeColor(opts.brand.primaryColor), accentColor: safeColor(opts.brand.accentColor, "#ff6b2c") };
  const w = opts.w ?? 600, h = opts.h ?? 500;
  const headlineLines = wrap(copy.headline, 22, 3);
  // Text column starts at the left edge, or at the right edge for Arabic. The
  // direction is set on the root so the banner does not inherit the page's
  // direction (an English banner in the Arabic app would otherwise be clipped).
  const x = opts.rtl ? w - 44 : 44;
  const ctaX = opts.rtl ? w - 244 : 44;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" direction="${opts.rtl ? "rtl" : "ltr"}"${opts.rtl ? ` xml:lang="ar"` : ""}>
  <title>${esc(bannerLabel(copy, productTitle, price))}</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${brand.primaryColor}"/>
      <stop offset="100%" stop-color="${brand.accentColor}" stop-opacity="0.45"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" fill="none" stroke="#ffffff" stroke-opacity="0.15" rx="14"/>
  <text x="${x}" y="70" fill="#ffffff" opacity="0.7" font-family="system-ui,sans-serif" font-size="14" letter-spacing="2">${esc(brand.name.toUpperCase())}</text>
  ${headlineLines.map((ln, i) => `<text x="${x}" y="${150 + i * 46}" fill="#ffffff" font-family="system-ui,sans-serif" font-size="38" font-weight="700">${esc(ln)}</text>`).join("\n  ")}
  <text x="${x}" y="${h - 150}" fill="#ffffff" opacity="0.85" font-family="system-ui,sans-serif" font-size="17">${esc(productTitle)}</text>
  ${price ? `<text x="${x}" y="${h - 118}" fill="${brand.accentColor}" font-family="system-ui,sans-serif" font-size="26" font-weight="700">${esc(price)}</text>` : ""}
  <rect x="${ctaX}" y="${h - 90}" width="200" height="46" rx="23" fill="${brand.accentColor}"/>
  <text x="${ctaX + 100}" y="${h - 60}" fill="#ffffff" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="600">${esc(copy.cta)}</text>
</svg>`;
}
