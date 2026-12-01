import { NextRequest, NextResponse } from "next/server";
import { isAdminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { gate } from "@/lib/api/respond";
import { readJsonBody } from "@/lib/api/body";
import { handleTrack } from "@/lib/ingest/handlers";
import { supabaseIngestStore } from "@/lib/ingest/supabase-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// CAPI-style server-side event intake. Requires an API key when the database
// is configured; the organization comes from the key. Optionally records an
// attribution touchpoint when conversion_id + channel are supplied.
export async function POST(req: NextRequest) {
  const g = await gate(req, 300); if (g.error) return g.error;
  const parsed = await readJsonBody(req); if (!parsed.ok) return parsed.response;
  const body = parsed.body;
  const persist = isAdminConfigured();
  const res = await handleTrack(body, {
    persist, keyOrgId: g.ctx!.orgId, store: persist ? supabaseIngestStore(createAdminClient()) : undefined,
  });
  return NextResponse.json(res.body, { status: res.status, ...(res.headers ? { headers: res.headers } : {}) });
}
