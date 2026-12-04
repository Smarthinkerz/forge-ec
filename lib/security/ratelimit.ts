// Rate limiter: in-memory sliding window by default; structured to swap in
// Upstash Redis (UPSTASH_REDIS_REST_URL/TOKEN) for multi-instance deployments.
interface Bucket { hits: number[]; windowMs: number; }
// One map per namespace (the key prefix before the first ":"), so a flood of
// one kind of key (for example api:<ip>) cannot evict another (ai:org:<id>).
const stores = new Map<string, Map<string, Bucket>>();
function storeFor(key: string): Map<string, Bucket> {
  const ns = key.split(":", 1)[0];
  let m = stores.get(ns);
  if (!m) { m = new Map(); stores.set(ns, m); }
  return m;
}

/**
 * Upper bound on tracked keys per namespace. Keys come from client supplied headers, so
 * without a bound a client rotating x-forwarded-for could grow memory forever.
 */
export const MAX_KEYS = 10_000;

/** Drop expired buckets; if still over 90% of the bound, drop the least recently used. */
function prune(store: Map<string, Bucket>, now: number) {
  for (const [k, b] of store) {
    if (b.hits.length === 0 || now - b.hits[b.hits.length - 1] >= b.windowMs) store.delete(k);
  }
  // Map keeps insertion order and rateLimit re inserts on every hit, so the
  // first keys are the least recently used.
  for (const k of store.keys()) {
    if (store.size < MAX_KEYS * 0.9) break;
    store.delete(k);
  }
}

export interface RateResult { allowed: boolean; remaining: number; resetMs: number; }

export function rateLimit(key: string, limit = 60, windowMs = 60_000): RateResult {
  const now = Date.now();
  const store = storeFor(key);
  const b = store.get(key) ?? { hits: [], windowMs };
  b.windowMs = windowMs;
  b.hits = b.hits.filter((t) => now - t < windowMs);
  store.delete(key); // re insert below so iteration order tracks recent use
  if (store.size >= MAX_KEYS) prune(store, now);
  if (b.hits.length >= limit) {
    store.set(key, b);
    return { allowed: false, remaining: 0, resetMs: windowMs - (now - b.hits[0]) };
  }
  b.hits.push(now);
  store.set(key, b);
  return { allowed: true, remaining: limit - b.hits.length, resetMs: windowMs };
}

export function _resetRateLimit() { stores.clear(); } // test helper
export function _rateLimitSize(namespace: string) { return stores.get(namespace)?.size ?? 0; } // test helper
