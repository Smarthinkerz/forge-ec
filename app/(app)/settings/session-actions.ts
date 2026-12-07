"use server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { signOutOthersWith, type SignOutOthersState } from "@/lib/settings/sessions";

// Settings: sign out every other browser and device, keep this one.
export async function signOutOthersAction(): Promise<SignOutOthersState> {
  if (!isSupabaseConfigured()) return { code: "failed" };
  try {
    const supabase = await createClient();
    return await signOutOthersWith(supabase.auth);
  } catch {
    return { code: "failed" };
  }
}
