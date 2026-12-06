"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { nextAfterAuth, cleanPlan, emailRedirectUrl } from "@/lib/auth-redirect";
import { allowSignIn, allowSignUp, requestIp } from "@/lib/security/auth-limits";
import { authFail, authErrorCode, type AuthState as State } from "@/lib/auth-errors";

export async function signIn(_p: State, fd: FormData): Promise<State> {
  if (!isSupabaseConfigured()) return authFail("notConfigured");
  const email = String(fd.get("email") ?? "").trim().slice(0, 254);
  if (!allowSignIn(await requestIp(), email)) return authFail("rateLimited");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email, password: String(fd.get("password") ?? ""),
  });
  if (error) return authFail(authErrorCode(error, "in"));
  revalidatePath("/", "layout");
  redirect(nextAfterAuth(fd.get("plan")));
}

export async function signUp(_p: State, fd: FormData): Promise<State> {
  if (!isSupabaseConfigured()) return authFail("notConfigured");
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return authFail("passwordShort");
  const plan = cleanPlan(fd.get("plan"));
  if (!allowSignUp(await requestIp())) return authFail("rateLimited");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(fd.get("email") ?? "").trim().slice(0, 254), password,
    options: {
      data: { full_name: String(fd.get("fullName") ?? "").trim().slice(0, 120), org_name: String(fd.get("orgName") ?? "").trim().slice(0, 120) },
      emailRedirectTo: emailRedirectUrl(process.env.NEXT_PUBLIC_APP_URL, plan),
    },
  });
  if (error) return authFail(authErrorCode(error, "up"));
  // Email confirmation OFF -> a session exists now, go straight to plan/checkout.
  if (data.session) { revalidatePath("/", "layout"); redirect(nextAfterAuth(plan)); }
  // Email confirmation ON -> ask them to confirm, preserving the chosen plan.
  redirect(`/login?checkEmail=1${plan ? `&plan=${plan}` : ""}`);
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
