// Money / number / ROAS formatting — pure + testable.
export function formatMoney(amount: number, currency = "USD", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}
export function formatCompact(n: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
/** Short dollar label for a chart axis: $500, $1.5K, $24K. Keeps one decimal so
 *  a small store does not get the same label on several ticks. */
export function formatAxisMoney(n: number): string {
  return `$${formatCompact(n)}`;
}
/** Whole number with separators, the same on the server and in every browser. */
export function formatCount(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}
/** Date, or date and time, in the screen's language with the digits the rest of the app uses. */
export function formatWhen(iso: string, locale: string, opts: { time?: boolean; timeZone?: string } = {}): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(`${locale}-u-ca-gregory-nu-latn`, {
    dateStyle: "medium", ...(opts.time ? { timeStyle: "short" as const } : {}), ...(opts.timeZone ? { timeZone: opts.timeZone } : {}),
  }).format(d);
}
/** ROAS = revenue / spend. Returns 0 when spend is 0 to avoid Infinity. */
export function roas(revenue: number, spend: number): number {
  if (spend <= 0) return 0;
  return Math.round((revenue / spend) * 100) / 100;
}
export function pct(n: number): string {
  const s = n > 0 ? "+" : "";
  return `${s}${Math.round(n * 10) / 10}%`;
}

/**
 * Wraps merchant text (a product or campaign name) in Unicode first strong
 * isolate marks, so it keeps its own direction where an element like <bdi>
 * cannot be used, such as the text of a select option in the Arabic layout.
 */
export function isolate(s: string): string {
  return `⁨${s}⁩`;
}

/**
 * Readable text color for a solid background given as #rgb or #rrggbb:
 * whichever of white or near black has the higher WCAG contrast ratio.
 * Anything unparseable falls back to near black.
 */
export function readableTextOn(hex: string): "#ffffff" | "#0b0e14" {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#0b0e14";
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  const lum = (r: number, g: number, b: number) => {
    const [x, y, z] = [r, g, b].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const bg = lum(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
  const white = 1.05 / (bg + 0.05);
  const dark = (bg + 0.05) / (lum(11, 14, 20) + 0.05);
  return white >= dark ? "#ffffff" : "#0b0e14";
}
