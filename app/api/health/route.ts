import { NextResponse } from "next/server";
import { systemReadiness } from "@/lib/system/readiness";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public liveness probe. It reports only whether the app is up and whether the
// core (database and auth) is configured. Which AI, billing, messaging or rate
// limit providers are set up is not exposed here, because that tells an
// attacker which integrations and protections exist. Operators get the full
// component list from `npm run preflight` on the server.
export async function GET() {
  const r = systemReadiness();
  return NextResponse.json(
    { status: "ok", time: new Date().toISOString(), mode: r.mode, coreReady: r.coreReady },
    { headers: { "Cache-Control": "no-store" } },
  );
}
