import { NextResponse } from "next/server";
import { z } from "zod";
import { gate } from "@/lib/api/respond";
import { readJsonBody } from "@/lib/api/body";
import { sustainabilityScore } from "@/lib/sustainability";
export const dynamic = "force-dynamic";
const MAX_COUNT = 1e12;
const schema = z.object({
  channel: z.string().trim().min(1).max(40),
  impressions: z.number().finite().min(0).max(MAX_COUNT),
  conversions: z.number().finite().min(0).max(MAX_COUNT),
});
export async function POST(req: Request) {
  const g = await gate(req, 60, { requireKey: true }); if (g.error) return g.error;
  const read = await readJsonBody(req); if (!read.ok) return read.response;
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "validation failed" }, { status: 422 });
  return NextResponse.json({ data: sustainabilityScore(parsed.data) });
}
