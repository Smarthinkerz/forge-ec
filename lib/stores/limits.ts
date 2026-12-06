// lib/stores/limits.ts
// Hourly cap on live store fetches (connect and resync). Each one pulls the
// whole catalog from a caller supplied store API, so without a cap a member,
// or anyone on an open demo deployment, could loop the action and use the
// server to hammer a third party store.

import { rateLimit } from "@/lib/security/ratelimit";

/** Live connects and resyncs per organization per hour. */
export const STORE_SYNC_ORG_HOURLY = 30;
/** Same, per client address, for an open demo deployment without a database. */
export const STORE_SYNC_IP_HOURLY = 10;
const HOUR = 60 * 60 * 1000;

export const STORE_RATE_LIMITED = "Too many store syncs in the last hour. Please wait a while and try again.";

/** Pure check: counts one live fetch against the quota; false when over it. */
export function allowStoreSync(scope: { orgId: string } | { ip: string }): boolean {
  return "orgId" in scope
    ? rateLimit(`store:org:${scope.orgId}`, STORE_SYNC_ORG_HOURLY, HOUR).allowed
    : rateLimit(`store:ip:${scope.ip || "anon"}`, STORE_SYNC_IP_HOURLY, HOUR).allowed;
}

/** Request scoped check: the org when signed in, otherwise the client address. */
export async function allowLiveSync(orgId: string | null): Promise<boolean> {
  if (orgId) return allowStoreSync({ orgId });
  const { headers } = await import("next/headers");
  const { clientIpFromHeaders } = await import("@/lib/security/client-ip");
  return allowStoreSync({ ip: clientIpFromHeaders(await headers()) });
}
