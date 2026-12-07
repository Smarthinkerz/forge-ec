"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { nextAfterAuth, cleanPlan, emailRedirectUrl, recoveryRedirectUrl } from "@/lib/auth-redirect";
import { allowSignIn, allowSignUp, allowPasswordReset, allowPasswordUpdate, requestIp } from "@/lib/security/auth-limits";
import { authFail, authErrorCode, type AuthState as State } from "@/lib/auth-errors";
import { signOutOtherSessions, signOutThisDevice } from "@/lib/settings/sessions";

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

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Sends a password reset link. The answer is the same whether or not the
// address has an account, so this form cannot be used to find accounts.
export async function requestPasswordReset(_p: State, fd: FormData): Promise<State> {
  if (!isSupabaseConfigured()) return authFail("notConfigured");
  const email = String(fd.get("email") ?? "").trim().slice(0, 254);
  if (!EMAIL_SHAPE.test(email)) return authFail("invalidEmail");
  if (!allowPasswordReset(await requestIp(), email)) return authFail("rateLimited");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: recoveryRedirectUrl(process.env.NEXT_PUBLIC_APP_URL),
  });
  if (error) {
    const code = authErrorCode(error, "reset");
    if (code === "rateLimited" || code === "invalidEmail") return authFail(code);
    // Any other failure answers like a success, so an unknown or blocked
    // address looks the same as a real one.
  }
  return { sent: true };
}

// Saves a new password for the user signed in by the reset link.
export async function updatePassword(_p: State, fd: FormData): Promise<State> {
  if (!isSupabaseConfigured()) return authFail("notConfigured");
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return authFail("passwordShort");
  if (password.length > 256) return authFail("weakPassword");
  if (password !== String(fd.get("confirm") ?? "")) return authFail("passwordMismatch");
  if (!allowPasswordUpdate(await requestIp())) return authFail("rateLimited");
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data?.user) return authFail("resetExpired");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return authFail(authErrorCode(error, "reset"));
  // A reset often follows a lost or stolen account: end every other session.
  await signOutOtherSessions(supabase.auth);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await signOutThisDevice(supabase.auth);
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
