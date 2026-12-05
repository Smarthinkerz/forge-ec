// lib/security/client-ip.ts
// Which client address to key rate limits and the AI spend guard on.
//
// x-forwarded-for is a comma separated list. Each proxy appends the address it
// received the request from, so only the entries added by our own proxies are
// trustworthy; anything to their left was sent by the client and can be forged.
// Using the leftmost entry let a caller rotate the header to escape every
// per client limit.
//
// We therefore count from the right: with TRUSTED_PROXY_HOPS proxies in front
// of the app (default 1, e.g. Vercel or a single nginx), the client address is
// the entry that many places from the end. If the header has fewer entries than
// that, the leftmost one is used (the request came through fewer proxies).

const DEFAULT_HOPS = 1;
const MAX_HOPS = 10;

export function trustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS;
  if (raw === undefined || raw.trim() === "") return DEFAULT_HOPS;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return DEFAULT_HOPS;
  return Math.min(n, MAX_HOPS);
}

/** Bounded so a forged value cannot bloat rate limit keys or logs. */
function clean(v: string | undefined): string {
  const s = (v ?? "").trim();
  return s.length <= 64 && /^[0-9A-Za-z.:\[\]_-]+$/.test(s) ? s : "";
}

/** Client address from a headers object, or "anon" when none is usable. */
export function clientIpFromHeaders(h: Pick<Headers, "get">): string {
  const xff = h.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length) {
      const idx = Math.max(0, parts.length - trustedProxyHops());
      const ip = clean(parts[idx]);
      if (ip) return ip;
    }
  }
  return clean(h.get("x-real-ip") ?? undefined) || "anon";
}
