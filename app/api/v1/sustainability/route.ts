import { NextResponse } from "next/server";
import { z } from "zod";
import { gate } from "@/lib/api/respond";
import { readJsonBody } from "@/lib/api/body";
import { sustainabilityScore } from "@/lib/sustainability";
export const dynamic = "force-dynamic";
const schema = z.object({ channel: z.string(), impressions: z.number().min(0), conversions: z.number().min(0) });
export async function POST(req: Request) {
  const g = await gate(req, 60, { requireKey: true }); if (g.error) return g.error;
  const read = await readJsonBody(req); if (!read.ok) return read.response;
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json({ error: "validation failed" }, { status: 422 });
  return NextResponse.json({ data: sustainabilityScore(parsed.data) });
}
