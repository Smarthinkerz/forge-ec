"use server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { requestIp } from "@/lib/security/auth-limits";
import { authFail, type AuthState } from "@/lib/auth-errors";
import { changePasswordWith } from "@/lib/settings/password";

// Settings: change the signed in user's password (current password required).
export async function changePasswordAction(_p: AuthState, fd: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured()) return authFail("notConfigured");
  try {
    const supabase = await createClient();
    return await changePasswordWith(supabase.auth, await requestIp(), fd);
  } catch {
    return authFail("unknown");
  }
}
