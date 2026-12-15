// lib/stores/netguard.ts
// Outbound request guard for live store adapters. Store URLs come from users,
// so before any request we make sure the target is a public HTTPS host and not
// loopback, a private network, link local (cloud metadata) or similar. DNS is
// resolved and every resolved address is checked. Redirects are refused so a
// public host cannot bounce the request to an internal one.

import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

export type Resolver = (host: string) => Promise<string[]>;

const defaultResolver: Resolver = async (host) =>
  (await dnsLookup(host, { all: true, verbatim: true })).map((a) => a.address);

let resolver: Resolver = defaultResolver;

/** Test hook: swap the DNS resolver (pass nothing to restore the default). */
export function setResolverForTests(r?: Resolver): void {
  resolver = r ?? defaultResolver;
}

export class BlockedHostError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlockedHostError";
  }
}

function ipv4Parts(ip: string): number[] | null {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return parts;
}

function isBlockedV4(ip: string): boolean {
  const p = ipv4Parts(ip);
  if (!p) return true;
  const [a, b] = p;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier grade NAT
    (a === 169 && b === 254) ||           // link local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (p[2] === 0 || p[2] === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && p[2] === 100) ||
    (a === 203 && b === 0 && p[2] === 113) ||
    a >= 224                               // multicast and reserved
  );
}

function isBlockedV6(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (v === "::" || v === "::1") return true;
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isBlockedV4(mapped[1]);
  const hexMapped = v.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMapped) {
    const hi = parseInt(hexMapped[1], 16), lo = parseInt(hexMapped[2], 16);
    return isBlockedV4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  const first = parseInt(v.split(":")[0] || "0", 16);
  return (
    (first & 0xfe00) === 0xfc00 || // unique local fc00::/7
    (first & 0xffc0) === 0xfe80 || // link local fe80::/10
    (first & 0xff00) === 0xff00 || // multicast
    v.startsWith("64:ff9b:") ||    // NAT64
    v.startsWith("2001:db8:")      // documentation
  );
}

/** True when an IP literal must never be contacted. */
export function isBlockedAddress(ip: string): boolean {
  const kind = isIP(ip.replace(/^\[|\]$/g, ""));
  if (kind === 4) return isBlockedV4(ip);
  if (kind === 6) return isBlockedV6(ip);
  return true;
}

const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home", ".corp", ".intranet"];

/** Validates a URL for outbound use. Throws BlockedHostError when unsafe. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new BlockedHostError("Store URL is not valid."); }
  if (url.protocol !== "https:") throw new BlockedHostError("Store URL must use https.");
  if (url.username || url.password) throw new BlockedHostError("Store URL must not contain credentials.");
  if (url.port && url.port !== "443") throw new BlockedHostError("Store URL must use the default https port.");

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) throw new BlockedHostError("Store URL has no host.");

  if (isIP(host)) {
    if (isBlockedAddress(host)) throw new BlockedHostError("Store URL points to a private or reserved address.");
    return url;
  }
  if (host === "localhost" || !host.includes(".") || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    throw new BlockedHostError("Store URL must be a public host name.");
  }

  let addrs: string[];
  try { addrs = await resolver(host); } catch { throw new BlockedHostError("Store host could not be resolved."); }
  if (!addrs.length || addrs.some(isBlockedAddress)) {
    throw new BlockedHostError("Store host resolves to a private or reserved address.");
  }
  return url;
}

/** A store that does not answer in this time fails the sync instead of hanging it. */
export const STORE_TIMEOUT_MS = 20_000;

/** fetch() for user supplied store URLs: validates the host and refuses redirects. */
export async function guardedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await assertPublicUrl(input);
  let res: Response;
  try {
    res = await fetch(input, { ...init, redirect: "manual", signal: init.signal ?? AbortSignal.timeout(STORE_TIMEOUT_MS) });
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") throw new Error("The store did not answer in time.");
    throw e;
  }
  if (res.status >= 300 && res.status < 400) {
    throw new BlockedHostError("Store API answered with a redirect; enter the final store URL instead.");
  }
  return res;
}
