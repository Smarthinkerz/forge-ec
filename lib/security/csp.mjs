// Content Security Policy for ForgeEC.
//
// Two headers are sent:
// - Content-Security-Policy: a minimal policy that is safe to enforce on every
//   page today (no framing, no plugins, no <base> hijacking).
// - Content-Security-Policy-Report-Only: the full target policy. Browsers log
//   violations in the console without blocking, so it can be tightened and
//   later promoted to enforcing once no page reports a violation.

/** Origin of a URL, or null when the value is missing or invalid. */
function originOf(value) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/** Swagger UI on /api-docs loads its bundle and stylesheet from this CDN. */
export const SWAGGER_CDN = "https://unpkg.com";

export function enforcedCsp() {
  return ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'"].join("; ");
}

/**
 * @param {{ supabaseUrl?: string | undefined, dev?: boolean }} [opts]
 */
export function reportOnlyCsp(opts = {}) {
  const supabase = originOf(opts.supabaseUrl);
  const supabaseWs = supabase ? supabase.replace(/^http/, "ws") : null;
  const scriptSrc = ["'self'", "'unsafe-inline'", SWAGGER_CDN];
  if (opts.dev) scriptSrc.push("'unsafe-eval'");
  const connectSrc = ["'self'", supabase, supabaseWs].filter(Boolean);
  if (opts.dev) connectSrc.push("ws:");
  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    `style-src 'self' 'unsafe-inline' ${SWAGGER_CDN}`,
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connectSrc.join(" ")}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

/**
 * @param {{ supabaseUrl?: string | undefined, dev?: boolean }} [opts]
 */
export function cspHeaders(opts = {}) {
  return [
    { key: "Content-Security-Policy", value: enforcedCsp() },
    { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp(opts) },
  ];
}
