"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { nextAfterAuth, cleanPlan, emailRedirectUrl } from "@/lib/auth-redirect";
import { allowSignIn, allowSignUp, requestIp, AUTH_RATE_LIMITED } from "@/lib/security/auth-limits";

type State = { error?: string; code?: "rateLimited" } | undefined;

export async function signIn(_p: State, fd: FormData): Promise<State> {
  if (!isSupabaseConfigured()) return { error: "Auth not configured. Add Supabase keys to .env.local." };
  const email = String(fd.get("email") ?? "").trim().slice(0, 254);
  if (!allowSignIn(await requestIp(), email)) return { error: AUTH_RATE_LIMITED, code: "rateLimited" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email, password: String(fd.get("password") ?? ""),
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(nextAfterAuth(fd.get("plan")));
}

export async function signUp(_p: State, fd: FormData): Promise<State> {
  if (!isSupabaseConfigured()) return { error: "Auth not configured. Add Supabase keys to .env.local." };
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const plan = cleanPlan(fd.get("plan"));
  if (!allowSignUp(await requestIp())) return { error: AUTH_RATE_LIMITED, code: "rateLimited" };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(fd.get("email") ?? "").trim().slice(0, 254), password,
    options: {
      data: { full_name: String(fd.get("fullName") ?? "").trim().slice(0, 120), org_name: String(fd.get("orgName") ?? "").trim().slice(0, 120) },
      emailRedirectTo: emailRedirectUrl(process.env.NEXT_PUBLIC_APP_URL, plan),
    },
  });
  if (error) return { error: error.message };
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
