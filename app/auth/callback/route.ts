import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { resolveAuthCallback } from "@/lib/auth-redirect";

// Completes email confirmation: exchanges the one time code for a session cookie.
export async function GET(req: NextRequest) {
  let exchange = null;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    exchange = async (code: string) => supabase.auth.exchangeCodeForSession(code);
  }
  const path = await resolveAuthCallback(req.nextUrl.searchParams, exchange);
  return NextResponse.redirect(new URL(path, req.nextUrl.origin));
}
