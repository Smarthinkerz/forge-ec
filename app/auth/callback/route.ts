import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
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
  // A path only redirect keeps the visitor on the address they used. Behind a
  // proxy the request origin is the container's own (https://0.0.0.0:3000).
  redirect(await resolveAuthCallback(req.nextUrl.searchParams, exchange));
}
