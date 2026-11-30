// GA4-style source. Mock returns sessions/engagement; real hook documented.
// Real: GA4 Data API (set GA4_PROPERTY_ID + service-account creds) — see docs/INTEGRATIONS.md.
import { log } from "@/lib/observability/logger";

export interface GA4Summary { sessions: number; engagedSessions: number; engagementRate: number; conversions: number; source: string; }

export function isGA4Configured(): boolean {
  return Boolean(process.env.GA4_PROPERTY_ID && process.env.GA4_CREDENTIALS_JSON);
}

export async function getGA4Summary(): Promise<GA4Summary> {
  if (isGA4Configured()) {
    // The GA4 Data API call is not implemented yet. Setting the env vars must
    // not take the analytics page down, so keep serving the labeled sample.
    log("warn", "ga4.not_implemented", {});
  }
  return { sessions: 48230, engagedSessions: 31420, engagementRate: 0.651, conversions: 1840, source: "mock" };
}
